package ec.edu.uta.utaped;

import static org.junit.jupiter.api.Assertions.*;
import ec.edu.uta.utaped.institution.OrganizationService;
import ec.edu.uta.utaped.planning.WorkPlanService;
import ec.edu.uta.utaped.planning.WorkPlanModels.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.server.ResponseStatusException;

class OrganizationIntegrationTests extends WorkPlanIntegrationTests {
    @Autowired OrganizationService organization;
    @Autowired WorkPlanService plans;
    @Autowired ec.edu.uta.utaped.planning.DocumentAuthors authors;
    UUID scope() {
        openPeriod();var id=organization.createScope("admin@example.invalid",new OrganizationService.ScopeInput(group,period,null));
        organization.member(id,"admin@example.invalid",new OrganizationService.MemberInput(user,"MEMBER","Responsable",true,0L));
        organization.principal(id,"admin@example.invalid",new OrganizationService.PrincipalInput(user,0L));return id;
    }
    @Test void profileListsOnlyTheSignedInAccountsFunctionsAndScopes() throws Exception {
        scope();jdbc.update("UPDATE app_user SET can_approve=false WHERE email='user@example.invalid'");
        Browser owner=new Browser(),outsiderBrowser=new Browser(),anonymous=new Browser();
        owner.login("user@example.invalid",PASSWORD);outsiderBrowser.login("other@example.invalid",PASSWORD);
        assertEquals(401,anonymous.request("GET","/api/auth/profile",null,false).statusCode());
        var own=owner.request("GET","/api/auth/profile",null,false);assertEquals(200,own.statusCode());
        assertEquals(Boolean.FALSE,com.jayway.jsonpath.JsonPath.read(own.body(),"$.capabilities.approve"));
        assertEquals(Boolean.TRUE,com.jayway.jsonpath.JsonPath.read(own.body(),"$.capabilities.elaborate"));
        assertEquals("PRINCIPAL",com.jayway.jsonpath.JsonPath.read(own.body(),"$.scopes[0].role"));
        assertEquals(0,(int)com.jayway.jsonpath.JsonPath.read(outsiderBrowser.request("GET","/api/auth/profile",null,false).body(),"$.scopes.length()"));
    }
    @Test void scopedCreationProvidesCanonicalDefaultTitleAndStableRetryWithoutAClientTitle() throws Exception {
        UUID scope=scope(),key=UUID.randomUUID();Browser owner=new Browser();owner.login("user@example.invalid",PASSWORD);
        String expected="Plan de Trabajo: "+jdbc.queryForObject("SELECT name FROM institutional_group WHERE id=?",String.class,group);
        assertEquals(expected,plans.options("user@example.invalid").scopes().getFirst().suggestedTitle());
        String body="{\"groupId\":\""+group+"\",\"periodId\":\""+period+"\",\"requestKey\":\""+key+"\",\"scopeId\":\""+scope+"\"}";
        var created=owner.request("POST","/api/work-plans",body,true);assertEquals(200,created.statusCode());
        assertEquals(expected,com.jayway.jsonpath.JsonPath.read(created.body(),"$.title"));
        String id=com.jayway.jsonpath.JsonPath.read(created.body(),"$.id");
        jdbc.update("UPDATE institutional_group SET name='Grupo con denominación actualizada' WHERE id=?",group);
        var retried=owner.request("POST","/api/work-plans",body,true);assertEquals(200,retried.statusCode());
        assertEquals(id,com.jayway.jsonpath.JsonPath.read(retried.body(),"$.id"));assertEquals(expected,com.jayway.jsonpath.JsonPath.read(retried.body(),"$.title"));
        assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM work_plan WHERE scope_id=?",Integer.class,scope));
    }
    @Test void httpRoleMatrixAndMembershipRevocationKeepSessionsFromBypassingDocumentPermissions() throws Exception {
        UUID scope=scope();organization.member(scope,"admin@example.invalid",new OrganizationService.MemberInput(outsider,"MEMBER","Integrante",true,0L));
        assertEquals("PRINCIPAL",organization.scopes("user@example.invalid").getFirst().get("my_role"));assertEquals("MEMBER",organization.scopes("other@example.invalid").getFirst().get("my_role"));
        var plan=plans.create("user@example.invalid",new Create(group,period,UUID.randomUUID(),"Aceptación por rol",scope));
        Browser owner=new Browser(),member=new Browser(),administrator=new Browser(),anonymous=new Browser();
        owner.login("user@example.invalid",PASSWORD);member.login("other@example.invalid",PASSWORD);administrator.login("admin@example.invalid",PASSWORD);
        String path="/api/work-plans/"+plan.id();
        assertEquals(401,anonymous.request("GET",path,null,false).statusCode());
        assertEquals(200,owner.request("GET",path,null,false).statusCode());assertEquals(200,member.request("GET",path,null,false).statusCode());
        assertEquals(404,administrator.request("GET",path,null,false).statusCode());assertEquals(404,administrator.request("GET",path+"/artifacts",null,false).statusCode());
        assertEquals(403,member.request("PUT",path,updateBody(0,"Intrusión"),true).statusCode());assertEquals(403,member.request("POST",path+"/artifacts","{\"rowVersion\":0}",true).statusCode());
        assertEquals(403,owner.request("GET","/api/admin/users",null,false).statusCode());assertEquals(200,administrator.request("GET","/api/admin/users",null,false).statusCode());
        organization.member(scope,"admin@example.invalid",new OrganizationService.MemberInput(outsider,"MEMBER","Baja",false,1L));
        assertEquals(404,member.request("GET",path,null,false).statusCode());assertEquals(404,member.request("GET",path+"/artifacts",null,false).statusCode());
        assertEquals(404,member.request("GET",path+"/history",null,false).statusCode());assertEquals(200,owner.request("GET",path,null,false).statusCode());
        assertEquals("Aceptación por rol",plans.get(plan.id(),"user@example.invalid").title());assertEquals(0,plans.get(plan.id(),"user@example.invalid").rowVersion());
    }
    @Test void staleMembershipAndGeneralRemovalCannotOverwritePeriodMembership() throws Exception {
        UUID scope=scope();
        assertEquals(409,assertThrows(ResponseStatusException.class,()->organization.member(scope,"admin@example.invalid",new OrganizationService.MemberInput(user,"MEMBER","Cambio obsoleto",true,0L))).getStatusCode().value());
        Browser browser=new Browser();browser.login("admin@example.invalid",PASSWORD);
        assertEquals(409,browser.request("DELETE","/api/admin/groups/"+group+"/members/"+user,null,true).statusCode());
        assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM membership WHERE group_id=? AND user_id=?",Integer.class,group,user));
    }
    @Test void principalOnlyUniqueScopeAndExplicitHistoricalAccess() {
        UUID scope=scope();
        var plan=plans.create("user@example.invalid",new Create(group,period,UUID.randomUUID(),"Plan organizacional",scope));
        assertEquals(scope,plan.scopeId());assertEquals(user,plan.createdBy());assertTrue(plan.editable());
        var duplicate=assertThrows(ResponseStatusException.class,()->plans.create("user@example.invalid",new Create(group,period,UUID.randomUUID(),"Duplicado",scope)));assertEquals(409,duplicate.getStatusCode().value());
        organization.member(scope,"admin@example.invalid",new OrganizationService.MemberInput(outsider,"MEMBER","Nuevo integrante",true,0L));
        assertEquals(404,assertThrows(ResponseStatusException.class,()->plans.get(plan.id(),"other@example.invalid")).getStatusCode().value());
        organization.principal(scope,"admin@example.invalid",new OrganizationService.PrincipalInput(outsider,1L));
        assertTrue(plans.get(plan.id(),"other@example.invalid").editable());assertFalse(plans.get(plan.id(),"user@example.invalid").editable());
        assertEquals(403,assertThrows(ResponseStatusException.class,()->plans.update(plan.id(),"user@example.invalid",new Update(plan.rowVersion(),plan.title(),plan.institutionalUnit(),plan.career(),"No autorizado",""))).getStatusCode().value());
        assertEquals(404,assertThrows(ResponseStatusException.class,()->plans.get(plan.id(),"admin@example.invalid")).getStatusCode().value());
        organization.member(scope,"admin@example.invalid",new OrganizationService.MemberInput(user,"MEMBER","Responsable anterior",false,1L));
        assertEquals(404,assertThrows(ResponseStatusException.class,()->plans.get(plan.id(),"user@example.invalid")).getStatusCode().value());
        assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM work_plan WHERE id=?",Integer.class,plan.id()));
    }
    @Test void elaborationFunctionGatesPrincipalAndCoauthorCandidates() {
        UUID scope=scope();
        var plan=plans.create("user@example.invalid",new Create(group,period,UUID.randomUUID(),"Plan con funciones",scope));
        organization.member(scope,"admin@example.invalid",new OrganizationService.MemberInput(outsider,"MEMBER","Revisor del área",true,0L));
        jdbc.update("UPDATE app_user SET can_elaborate=false WHERE id=?",outsider);
        assertEquals(400,assertThrows(ResponseStatusException.class,()->organization.principal(scope,"admin@example.invalid",new OrganizationService.PrincipalInput(outsider,1L))).getStatusCode().value());
        assertTrue(authors.get(plan.id(),"user@example.invalid").candidates().stream().noneMatch(a->a.id().equals(outsider)));
        assertEquals(400,assertThrows(ResponseStatusException.class,()->authors.save(plan.id(),"user@example.invalid",new ec.edu.uta.utaped.planning.DocumentAuthors.Save(plan.rowVersion(),List.of(outsider)))).getStatusCode().value());
        jdbc.update("UPDATE app_user SET can_elaborate=true WHERE id=?",outsider);
        assertTrue(authors.get(plan.id(),"user@example.invalid").candidates().stream().anyMatch(a->a.id().equals(outsider)));
    }
    @Test void memberMayReadButNotEditAndCannotSpoofScopeOrCareer() {
        UUID scope=scope();organization.member(scope,"admin@example.invalid",new OrganizationService.MemberInput(outsider,"MEMBER","Colaborador",true,0L));
        var plan=plans.create("user@example.invalid",new Create(group,period,UUID.randomUUID(),"Plan compartido",scope));
        assertFalse(plans.get(plan.id(),"other@example.invalid").editable());
        assertEquals(403,assertThrows(ResponseStatusException.class,()->plans.create("other@example.invalid",new Create(group,period,UUID.randomUUID(),"Intrusión",scope))).getStatusCode().value());
        assertEquals(400,assertThrows(ResponseStatusException.class,()->plans.update(plan.id(),"user@example.invalid",new Update(plan.rowVersion(),plan.title(),plan.institutionalUnit(),"Carrera falsa","",""))).getStatusCode().value());
        assertEquals(409,assertThrows(ResponseStatusException.class,()->organization.createScope("admin@example.invalid",new OrganizationService.ScopeInput(group,period,null))).getStatusCode().value());
    }
}
