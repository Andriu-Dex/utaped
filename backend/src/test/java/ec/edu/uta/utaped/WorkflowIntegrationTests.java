package ec.edu.uta.utaped;

import static org.junit.jupiter.api.Assertions.*;
import com.jayway.jsonpath.JsonPath;
import ec.edu.uta.utaped.workflow.WorkflowModels.*;
import java.net.*;
import java.net.http.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
class WorkflowIntegrationTests {
    @Value("${local.server.port}") int port;@Autowired JdbcTemplate jdbc;@Autowired PasswordEncoder encoder;
    UUID admin,user,group,other;final JsonMapper json=JsonMapper.builder().build();
    class Browser {
        final HttpClient client=HttpClient.newBuilder().cookieHandler(new CookieManager(null,CookiePolicy.ACCEPT_ALL)).build();String token;
        HttpResponse<String> request(String method,String path,Object body,boolean csrf) throws Exception {
            var builder=HttpRequest.newBuilder(URI.create("http://localhost:"+port+path));
            if(body!=null) builder.header("Content-Type",path.endsWith("/login")?"application/x-www-form-urlencoded":"application/json");
            if(csrf) builder.header("X-CSRF-TOKEN",token);
            return client.send(builder.method(method,body==null?HttpRequest.BodyPublishers.noBody():HttpRequest.BodyPublishers.ofString(body instanceof String s?s:json.writeValueAsString(body))).build(),HttpResponse.BodyHandlers.ofString());
        }
        void login(String email) throws Exception {
            token=JsonPath.read(request("GET","/api/auth/csrf",null,false).body(),"$.token");
            assertEquals(204,request("POST","/api/auth/login","username="+email+"&password=Test-only-password-2026&captcha="+LoginChallenges.answer(client,port,jdbc),true).statusCode());
            token=JsonPath.read(request("GET","/api/auth/csrf",null,false).body(),"$.token");
        }
    }
    @BeforeEach void seed() {
        assertEquals("utaped_test",jdbc.queryForObject("SELECT current_database()",String.class));
        jdbc.execute("TRUNCATE app_user,institutional_group,academic_period,auth_throttle,SPRING_SESSION CASCADE");
        admin=UUID.randomUUID();user=UUID.randomUUID();group=UUID.randomUUID();other=UUID.randomUUID();
        for(var pair:Map.of(admin,"admin",user,"user").entrySet()) jdbc.update("INSERT INTO app_user(id,email,display_name,password_hash,system_role,must_change_password) VALUES (?,?,?,?,?,false)",pair.getKey(),pair.getValue()+"@example.invalid",pair.getValue(),encoder.encode("Test-only-password-2026"),pair.getKey().equals(admin)?"ADMIN":"USER");
        for(UUID id:List.of(group,other)) jdbc.update("INSERT INTO institutional_group(id,name,group_type) VALUES (?,?,'COMMISSION')",id,id.toString());
        jdbc.update("INSERT INTO membership(user_id,group_id,membership_role) VALUES (?,?,'COORDINATOR')",user,group);
    }
    String path(UUID id,String type) { return "/api/admin/groups/"+id+"/workflows/"+type; }
    Stage person() { return new Stage(UUID.randomUUID(),"Revisión técnica","REVIEW","PERSON",List.of(user),null,"",true); }
    @Test void userCapabilitiesNarrowStageCandidatesWithoutRemovingExistingAccess() throws Exception {
        var b=new Browser();b.login("admin@example.invalid");
        // Accounts created without explicit functions keep all of them.
        assertEquals("{t,t,t,t}",jdbc.queryForObject("SELECT ARRAY[can_elaborate,can_review,can_validate,can_approve]::text FROM app_user WHERE id=?",String.class,user));
        var input=new java.util.LinkedHashMap<String,Object>(Map.of("email","reviewer-only@example.invalid","firstNames","Revisora","lastNames","Solamente","systemRole","USER","temporaryPassword","Test-only-temporary-password-2026"));
        input.put("capabilities",List.of());
        assertEquals(400,b.request("POST","/api/admin/users",input,true).statusCode());
        input.put("capabilities",List.of("REVIEW"));
        var created=b.request("POST","/api/admin/users",input,true);assertEquals(200,created.statusCode(),created.body());
        UUID reviewer=UUID.fromString(JsonPath.read(created.body(),"$.id"));
        var profile=b.request("GET","/api/admin/users/"+reviewer,null,false).body();
        assertEquals(List.of(false,true,false,false),List.of(JsonPath.<Boolean>read(profile,"$.can_elaborate"),JsonPath.<Boolean>read(profile,"$.can_review"),JsonPath.<Boolean>read(profile,"$.can_validate"),JsonPath.<Boolean>read(profile,"$.can_approve")));

        String path=path(group,"T1");
        var approval=new Stage(UUID.randomUUID(),"Aprobación","APPROVE","PERSON",List.of(reviewer),null,"",true);
        var saved=b.request("PUT",path,new Save(0L,new Definition("Flujo por funciones",List.of(approval))),true);assertEquals(200,saved.statusCode(),saved.body());
        assertTrue(JsonPath.<List<String>>read(saved.body(),"$.blockers").stream().anyMatch(m->m.contains("no tiene la función de aprobar")),saved.body());
        var review=new Stage(UUID.randomUUID(),"Revisión","REVIEW","PERSON",List.of(reviewer),null,"",true);
        saved=b.request("PUT",path,new Save(1L,new Definition("Flujo por funciones",List.of(review,new Stage(UUID.randomUUID(),"Aprobación","APPROVE","PERSON",List.of(user),null,"",true)))),true);
        assertTrue(JsonPath.<List<String>>read(saved.body(),"$.blockers").isEmpty(),saved.body());

        long version=((Number)JsonPath.read(profile,"$.row_version")).longValue();
        var update=new java.util.LinkedHashMap<String,Object>(Map.of("rowVersion",version,"displayName","Revisora Solamente","systemRole","USER","firstNames","Revisora","lastNames","Solamente","capabilities",List.of("ELABORATE","APPROVE")));
        assertEquals(200,b.request("PUT","/api/admin/users/"+reviewer,update,true).statusCode());
        assertEquals("{t,f,f,t}",jdbc.queryForObject("SELECT ARRAY[can_elaborate,can_review,can_validate,can_approve]::text FROM app_user WHERE id=?",String.class,reviewer));
        update.remove("capabilities");update.put("rowVersion",version+1);
        assertEquals(200,b.request("PUT","/api/admin/users/"+reviewer,update,true).statusCode());
        assertEquals("{t,f,f,t}",jdbc.queryForObject("SELECT ARRAY[can_elaborate,can_review,can_validate,can_approve]::text FROM app_user WHERE id=?",String.class,reviewer));
    }
    @Test void orderedConfigurationImmutableRevisionsAndDocumentIsolation() throws Exception {
        var b=new Browser();b.login("admin@example.invalid");String path=path(group,"T1");
        var first=List.of(person(),new Stage(UUID.randomUUID(),"Decisión colegiada","APPROVE","COLLEGIATE",List.of(admin),null,"Órgano configurado",false));
        assertEquals(200,b.request("PUT",path,new Save(0L,new Definition("Flujo inicial",first)),true).statusCode());
        var configured=b.request("POST",path+"/revisions",new Version(1L),true);assertEquals(200,configured.statusCode(),configured.body());
        assertEquals(1,JsonPath.<Integer>read(configured.body(),"$.current.revisionNumber"));
        assertEquals(false,JsonPath.read(configured.body(),"$.current.definition.stages[1].requiresSignature"));
        assertEquals(1,JsonPath.<Integer>read(configured.body(),"$.current.definition.stages[1].assigneeIds.length()"));
        var reversed=List.of(first.get(1),first.get(0));
        assertEquals(200,b.request("PUT",path,new Save(2L,new Definition("Flujo cambiado",reversed)),true).statusCode());
        assertEquals("Flujo inicial",JsonPath.read(b.request("GET",path,null,false).body(),"$.current.definition.name"));
        configured=b.request("POST",path+"/revisions",new Version(3L),true);assertEquals(200,configured.statusCode());
        assertEquals("Flujo inicial",JsonPath.read(configured.body(),"$.revisions[1].definition.name"));
        assertEquals("Decisión colegiada",JsonPath.read(configured.body(),"$.current.definition.stages[0].label"));
        assertNull(JsonPath.read(b.request("GET",path(other,"T1"),null,false).body(),"$.current"));
        assertNull(JsonPath.read(b.request("GET",path(group,"T2"),null,false).body(),"$.current"));
        assertEquals(0,jdbc.queryForObject("SELECT count(*) FROM work_plan",Integer.class));
        var disabled=b.request("POST",path+"/disable",new Version(4L),true);assertEquals(200,disabled.statusCode());assertNull(JsonPath.read(disabled.body(),"$.current"));
        assertEquals(2,JsonPath.<Integer>read(disabled.body(),"$.revisions.length()"));
    }
    @Test void authorizationCsrfConcurrencyAndInactiveGroup() throws Exception {
        var anonymous=new Browser();assertEquals(401,anonymous.request("GET",path(group,"T1"),null,false).statusCode());
        var userBrowser=new Browser();userBrowser.login("user@example.invalid");assertEquals(403,userBrowser.request("GET",path(group,"T1"),null,false).statusCode());
        var b=new Browser();b.login("admin@example.invalid");String path=path(group,"T1");var body=new Save(0L,new Definition("Flujo",List.of(person())));
        assertEquals(403,b.request("PUT",path,body,false).statusCode());assertEquals(200,b.request("PUT",path,body,true).statusCode());
        assertEquals(409,b.request("PUT",path,body,true).statusCode());assertEquals(409,b.request("POST",path+"/revisions",new Version(0L),true).statusCode());
        jdbc.update("UPDATE institutional_group SET active=false WHERE id=?",group);
        assertEquals(false,JsonPath.read(b.request("GET",path,null,false).body(),"$.groupActive"));
        assertEquals(403,b.request("PUT",path,new Save(1L,body.definition()),true).statusCode());
        assertEquals(400,b.request("GET",path(group,"T4"),null,false).statusCode());
    }
    @Test void validationRejectsUnresolvedRecipientsAndPreservesDraft() throws Exception {
        var b=new Browser();b.login("admin@example.invalid");String path=path(group,"T1");
        var incomplete=new Stage(UUID.randomUUID(),"Etapa pendiente","REVIEW","PERSON",List.of(),null,"",true);
        assertEquals(200,b.request("PUT",path,new Save(0L,new Definition("Incompleto",List.of(incomplete))),true).statusCode());
        assertEquals(400,b.request("POST",path+"/revisions",new Version(1L),true).statusCode());
        var role=new Stage(UUID.randomUUID(),"Coordinación","VALIDATE","GROUP_ROLE",List.of(),"COORDINATOR","",true);
        assertEquals(200,b.request("PUT",path,new Save(1L,new Definition("Rol",List.of(role))),true).statusCode());
        jdbc.update("DELETE FROM membership WHERE group_id=?",group);
        assertEquals(400,b.request("POST",path+"/revisions",new Version(2L),true).statusCode());
        assertEquals(0,jdbc.queryForObject("SELECT count(*) FROM workflow_revision",Integer.class));
        var duplicate=new Save(2L,new Definition("Duplicados",List.of(person(),person())));
        var same=duplicate.definition().stages().getFirst();
        assertEquals(400,b.request("PUT",path,new Save(2L,new Definition("Duplicados",List.of(same,same))),true).statusCode());
        assertEquals(2,JsonPath.<Integer>read(b.request("GET",path,null,false).body(),"$.rowVersion"));
        assertEquals(400,b.request("PUT",path,new Save(2L,new Definition("",List.of())),true).statusCode());
    }
    @Test void personalParticipantsCannotBePublishedWithoutSignatures() throws Exception {
        var browser=new Browser();browser.login("admin@example.invalid");String path=path(group,"T1");
        var stage=new Stage(UUID.randomUUID(),"Revisión personal","REVIEW","PERSON",List.of(user),null,"",false);
        assertEquals(200,browser.request("PUT",path,new Save(0L,new Definition("Flujo",List.of(stage))),true).statusCode());
        assertEquals(400,browser.request("POST",path+"/revisions",new Version(1L),true).statusCode());
        assertEquals(200,browser.request("PUT",path,new Save(1L,new Definition("Flujo",List.of(person()))),true).statusCode());
        assertEquals(200,browser.request("POST",path+"/revisions",new Version(2L),true).statusCode());
    }
    @Test void externalValidationOutcomeMustEndInValidationWithoutInternalApproval() throws Exception {
        var browser=new Browser();browser.login("admin@example.invalid");String path=path(group,"T1");
        var stage=person();
        assertEquals(200,browser.request("PUT",path,new Save(0L,new Definition("Trámite externo",List.of(stage),false,"VALIDATED")),true).statusCode());
        assertEquals(400,browser.request("POST",path+"/revisions",new Version(1L),true).statusCode());
        var validation=new Stage(stage.id(),"Validación interna","VALIDATE",stage.recipientKind(),stage.assigneeIds(),stage.groupRole(),stage.recipientLabel(),true);
        assertEquals(200,browser.request("PUT",path,new Save(1L,new Definition("Trámite externo",List.of(validation),false,"VALIDATED")),true).statusCode());
        assertEquals(200,browser.request("POST",path+"/revisions",new Version(2L),true).statusCode());
        assertEquals("VALIDATED",JsonPath.read(browser.request("GET",path,null,false).body(),"$.current.definition.completionStatus"));
    }

}
