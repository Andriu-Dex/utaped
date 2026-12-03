package ec.edu.uta.utaped.institution;

import ec.edu.uta.utaped.audit.AuditService;
import ec.edu.uta.utaped.identity.Accounts;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class OrganizationService {
    public record CareerInput(@NotBlank @Pattern(regexp="[A-Z0-9_-]{1,30}") String code,@NotBlank @Size(max=160) String name,UUID institutionalUnitId) { public CareerInput(String code,String name) { this(code,name,null); } }
    public record ScopeInput(@NotNull UUID groupId,@NotNull UUID periodId,UUID careerId,UUID institutionalUnitId) { public ScopeInput(UUID groupId,UUID periodId,UUID careerId) { this(groupId,periodId,careerId,null); } }
    public record MemberInput(@NotNull UUID userId,@NotBlank @Pattern(regexp="MEMBER|COORDINATOR") String membershipRole,
        @NotNull @Size(max=160) String positionLabel,@NotNull Boolean active,@NotNull @PositiveOrZero Long rowVersion,Boolean passwordResetAuthorized) {
        public MemberInput(UUID userId,String role,String position,Boolean active,Long version) { this(userId,role,position,active,version,null); }
    }
    public record CareerUpdate(@NotBlank @Pattern(regexp="[A-Z0-9_-]{1,30}") String code,@NotBlank @Size(max=160) String name,@NotNull Boolean active,@NotNull @PositiveOrZero Long rowVersion) {}
    public record PrincipalInput(@NotNull UUID userId,@NotNull @PositiveOrZero Long rowVersion) {}
    private final JdbcTemplate jdbc; private final Accounts accounts; private final AuditService audit;
    public OrganizationService(JdbcTemplate jdbc,Accounts accounts,AuditService audit) { this.jdbc=jdbc;this.accounts=accounts;this.audit=audit; }
    private ResponseStatusException invalid(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST,message); }
    private void admin(String email) { if(!accounts.current(email).systemRole().equals("ADMIN")) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Acceso administrativo requerido."); }
    public List<Map<String,Object>> careers() { return jdbc.queryForList("SELECT * FROM academic_career ORDER BY name,id"); }
    public List<Map<String,Object>> scopes(String email) {
        var actor=accounts.current(email);
        return jdbc.queryForList("""
            SELECT s.*,iu.name AS institutional_unit_name,iu.unit_type AS institutional_unit_type,g.name AS group_name,p.name AS period_name,p.status AS period_status,c.name AS career_name,u.display_name AS principal_name,
              (SELECT count(*) FROM scope_member m JOIN app_user a ON a.id=m.user_id WHERE m.scope_id=s.id AND m.active AND a.active) AS member_count,
              CASE WHEN s.principal_user_id=? THEN 'PRINCIPAL' ELSE (SELECT m.membership_role FROM scope_member m WHERE m.scope_id=s.id AND m.user_id=? AND m.active) END AS my_role
            FROM organizational_scope s JOIN institutional_unit iu ON iu.id=s.institutional_unit_id JOIN institutional_group g ON g.id=s.group_id JOIN academic_period p ON p.id=s.period_id
            LEFT JOIN academic_career c ON c.id=s.career_id LEFT JOIN app_user u ON u.id=s.principal_user_id
            WHERE ? OR (s.active AND g.active AND EXISTS (SELECT 1 FROM scope_member m WHERE m.scope_id=s.id AND m.user_id=? AND m.active))
            ORDER BY p.starts_on DESC,g.name,c.name NULLS FIRST,s.id
            """,actor.id(),actor.id(),actor.systemRole().equals("ADMIN"),actor.id());
    }
    public List<Map<String,Object>> members(UUID scope,String email) {
        if(scopes(email).stream().noneMatch(s->scope.equals(s.get("id")))) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Comisión no disponible.");
        return jdbc.queryForList("SELECT m.*,u.display_name,u.active AS user_active FROM scope_member m JOIN app_user u ON u.id=m.user_id WHERE m.scope_id=? ORDER BY u.display_name,u.id",scope);
    }
    @Transactional public UUID createCareer(String email,CareerInput input) {
        admin(email);UUID id=UUID.randomUUID();
        UUID unit=input.institutionalUnitId()==null?InstitutionalUnits.FISEI:input.institutionalUnitId();
        if(jdbc.queryForList("SELECT id FROM institutional_unit WHERE id=? AND active AND unit_type='ACADEMIC' FOR SHARE",unit).isEmpty()) throw invalid("Seleccione una unidad académica activa.");
        if(jdbc.queryForObject("SELECT count(*) FROM academic_career WHERE code=? OR name=?",Integer.class,input.code(),input.name().trim())>0) throw invalid("La carrera ya está registrada.");
        jdbc.update("INSERT INTO academic_career(id,code,name,institutional_unit_id) VALUES (?,?,?,?)",id,input.code(),input.name().trim(),unit);audit.record(accounts.current(email).id(),"CAREER_CREATED",id);return id;
    }
    @Transactional public void updateCareer(UUID id,String email,CareerUpdate input) {
        admin(email);
        var row=jdbc.queryForList("SELECT row_version FROM academic_career WHERE id=? FOR UPDATE",id);
        if(row.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Carrera no disponible.");
        if(((Number)row.getFirst().get("row_version")).longValue()!=input.rowVersion()) throw new ResponseStatusException(HttpStatus.CONFLICT,"La carrera cambió. Recargue antes de guardar.");
        if(jdbc.queryForObject("SELECT count(*) FROM academic_career WHERE id<>? AND (code=? OR name=?)",Integer.class,id,input.code(),input.name().trim())>0) throw invalid("La carrera ya está registrada.");
        jdbc.update("UPDATE academic_career SET code=?,name=?,active=?,row_version=row_version+1 WHERE id=?",input.code(),input.name().trim(),input.active(),id);
        audit.record(accounts.current(email).id(),"CAREER_UPDATED",id);
    }
    public Map<String,Object> history(UUID scope,String email) {
        members(scope,email);
        return Map.of("memberships",jdbc.queryForList("SELECT h.*,u.display_name,a.display_name AS changed_by_name FROM scope_membership_history h JOIN app_user u ON u.id=h.user_id LEFT JOIN app_user a ON a.id=h.changed_by WHERE scope_id=? ORDER BY h.created_at DESC,h.id",scope),
            "principals",jdbc.queryForList("SELECT h.*,u.display_name,a.display_name AS changed_by_name FROM scope_principal_history h JOIN app_user u ON u.id=h.user_id LEFT JOIN app_user a ON a.id=h.changed_by WHERE scope_id=? ORDER BY h.created_at DESC,h.id",scope));
    }
    @Transactional public UUID createScope(String email,ScopeInput input) {
        admin(email);
        new PeriodGuard(jdbc).writable(input.periodId());
        if(jdbc.queryForObject("SELECT count(*) FROM academic_period WHERE id=? AND workflow_locked_at IS NOT NULL",Integer.class,input.periodId())>0) throw new ResponseStatusException(HttpStatus.CONFLICT,"Las comisiones del período activado están bloqueadas. Configure el siguiente período.");
        jdbc.queryForList("SELECT id FROM institutional_group WHERE id=? FOR UPDATE",input.groupId());
        if(jdbc.queryForObject("SELECT count(*) FROM institutional_group WHERE id=? AND active",Integer.class,input.groupId())==0 || jdbc.queryForObject("SELECT count(*) FROM academic_period WHERE id=?",Integer.class,input.periodId())==0) throw invalid("Seleccione grupo y período válidos.");
        if(input.careerId()!=null && jdbc.queryForObject("SELECT count(*) FROM academic_career WHERE id=? AND active",Integer.class,input.careerId())==0) throw invalid("Seleccione una carrera activa.");
        UUID unit=input.institutionalUnitId();
        if(unit==null) unit=input.careerId()==null?InstitutionalUnits.FISEI:jdbc.queryForObject("SELECT institutional_unit_id FROM academic_career WHERE id=?",UUID.class,input.careerId());
        var units=jdbc.queryForList("SELECT unit_type FROM institutional_unit WHERE id=? AND active FOR SHARE",unit);
        if(units.isEmpty()) throw invalid("Seleccione una unidad institucional activa.");
        if(input.careerId()!=null && (!units.getFirst().get("unit_type").equals("ACADEMIC") || jdbc.queryForObject("SELECT count(*) FROM academic_career WHERE id=? AND institutional_unit_id=? AND active",Integer.class,input.careerId(),unit)==0)) throw invalid("La carrera debe pertenecer a la unidad académica seleccionada.");
        if(jdbc.queryForObject("SELECT count(*) FROM organizational_scope WHERE group_id=? AND period_id=? AND institutional_unit_id=? AND career_id IS NOT DISTINCT FROM ?::uuid",Integer.class,input.groupId(),input.periodId(),unit,input.careerId())>0) throw new ResponseStatusException(HttpStatus.CONFLICT,"Esa comisión ya está registrada.");
        UUID id=UUID.randomUUID();jdbc.update("INSERT INTO organizational_scope(id,group_id,period_id,career_id,institutional_unit_id) VALUES (?,?,?,?,?)",id,input.groupId(),input.periodId(),input.careerId(),unit);audit.record(accounts.current(email).id(),"SCOPE_CREATED",id);return id;
    }
    private Map<String,Object> lock(UUID scope) {
        var periods=jdbc.queryForList("SELECT period_id FROM organizational_scope WHERE id=?",UUID.class,scope);
        if(!periods.isEmpty()) new PeriodGuard(jdbc).writable(periods.getFirst());
        return jdbc.queryForList("SELECT * FROM organizational_scope WHERE id=? FOR UPDATE",scope).stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Comisión no disponible."));
    }
    private boolean coordinates(UUID scope,UUID user) {
        return jdbc.queryForObject("""
            SELECT count(*) FROM scope_member m JOIN app_user u ON u.id=m.user_id AND u.active
            JOIN organizational_scope s ON s.id=m.scope_id AND s.active JOIN institutional_group g ON g.id=s.group_id AND g.active
            JOIN academic_period cp ON cp.id=s.period_id AND cp.status='ACTIVE'
            WHERE m.scope_id=? AND m.user_id=? AND m.active AND m.membership_role='COORDINATOR'
            """,Integer.class,scope,user)>0;
    }
    /** Searches active accounts a coordinator may add to their scope: name only, a few results, never the whole directory. */
    public List<Map<String,Object>> candidates(UUID scope,String email,String query) {
        var actor=accounts.current(email);
        if(!actor.systemRole().equals("ADMIN")&&!coordinates(scope,actor.id())) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Solo la coordinación de la comisión puede gestionar integrantes.");
        String term=query==null?"":query.strip();
        if(term.isEmpty()) return List.of();
        if(term.length()>100) throw invalid("La búsqueda admite hasta 100 caracteres.");
        return jdbc.queryForList("""
            SELECT u.id,u.display_name FROM app_user u WHERE u.active AND u.system_role='USER' AND position(lower(?) in lower(u.display_name))>0
              AND NOT EXISTS(SELECT 1 FROM scope_member m WHERE m.scope_id=? AND m.user_id=u.id AND m.active)
            ORDER BY u.display_name,u.id LIMIT 20
            """,term,scope);
    }
    @Transactional public void member(UUID scope,String email,MemberInput input) {
        var actor=accounts.current(email);
        if(!actor.systemRole().equals("ADMIN")) {
            // Delegation is limited to ordinary members: coordinators cannot grant coordination, recovery rights or change themselves.
            boolean existingCoordinator=jdbc.queryForObject("SELECT count(*) FROM scope_member WHERE scope_id=? AND user_id=? AND membership_role='COORDINATOR'",Integer.class,scope,input.userId())>0;
            if(!coordinates(scope,actor.id())||!input.membershipRole().equals("MEMBER")||input.passwordResetAuthorized()!=null||input.userId().equals(actor.id())||existingCoordinator)
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,"La coordinación de la comisión solo puede agregar o retirar integrantes.");
        }
        boolean delegated=!actor.systemRole().equals("ADMIN");
        var current=lock(scope);
        if(jdbc.queryForObject("SELECT count(*) FROM app_user WHERE id=? AND active AND (? OR system_role='USER')",Integer.class,input.userId(),actor.systemRole().equals("ADMIN"))==0) throw invalid("Seleccione un usuario activo.");
        if(!input.active() && input.userId().equals(current.get("principal_user_id"))) throw invalid("Designe otro responsable principal antes de retirar esta pertenencia.");
        var previous=jdbc.queryForList("SELECT row_version FROM scope_member WHERE scope_id=? AND user_id=?",scope,input.userId());
        long version=previous.isEmpty()?0:((Number)previous.getFirst().get("row_version")).longValue();
        if(version!=input.rowVersion()) throw new ResponseStatusException(HttpStatus.CONFLICT,"La pertenencia cambió. Recargue antes de guardar.");
        boolean reset=input.passwordResetAuthorized()!=null?input.passwordResetAuthorized():jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM scope_member WHERE scope_id=? AND user_id=? AND password_reset_authorized)",Boolean.class,scope,input.userId());
        reset=reset&&input.active()&&input.membershipRole().equals("COORDINATOR");
        jdbc.update("""
            INSERT INTO scope_member(scope_id,user_id,membership_role,position_label,active,row_version) VALUES (?,?,?,?,?,1)
            ON CONFLICT(scope_id,user_id) DO UPDATE SET membership_role=excluded.membership_role,position_label=excluded.position_label,active=excluded.active,row_version=scope_member.row_version+1
            """,scope,input.userId(),input.membershipRole(),input.positionLabel().trim(),input.active());
        jdbc.update("UPDATE scope_member SET password_reset_authorized=?,delegated=? WHERE scope_id=? AND user_id=?",reset,delegated,scope,input.userId());
        jdbc.update("INSERT INTO scope_membership_history(id,scope_id,user_id,membership_role,position_label,active,password_reset_authorized,row_version,changed_by,origin) SELECT ?,scope_id,user_id,membership_role,position_label,active,password_reset_authorized,row_version,?,'CHANGE' FROM scope_member WHERE scope_id=? AND user_id=?",UUID.randomUUID(),accounts.current(email).id(),scope,input.userId());
        // General membership remains a navigation projection, not authority over scoped documents.
        if(input.active()) jdbc.update("INSERT INTO membership(user_id,group_id,membership_role) VALUES (?,?,?) ON CONFLICT(user_id,group_id) DO NOTHING",input.userId(),current.get("group_id"),input.membershipRole());
        audit.record(accounts.current(email).id(),"SCOPE_MEMBERSHIP_UPDATED",scope,input.userId());
    }
    @Transactional public void principal(UUID scope,String email,PrincipalInput input) {
        admin(email);var current=lock(scope);
        if(((Number)current.get("row_version")).longValue()!=input.rowVersion()) throw new ResponseStatusException(HttpStatus.CONFLICT,"La comisión cambió. Recargue antes de guardar.");
        if(jdbc.queryForObject("SELECT count(*) FROM scope_member m JOIN app_user u ON u.id=m.user_id WHERE m.scope_id=? AND m.user_id=? AND m.active AND u.active",Integer.class,scope,input.userId())==0) throw invalid("El responsable principal debe ser un integrante activo de la comisión.");
        if(!Boolean.TRUE.equals(jdbc.queryForObject("SELECT can_elaborate FROM app_user WHERE id=?",Boolean.class,input.userId()))) throw invalid("El responsable principal debe tener la función de elaborar documentos.");
        jdbc.update("UPDATE organizational_scope SET principal_user_id=?,row_version=row_version+1 WHERE id=?",input.userId(),scope);
        jdbc.update("INSERT INTO scope_principal_history(id,scope_id,previous_user_id,user_id,changed_by,origin) VALUES (?,?,?,?,?,'CHANGE')",UUID.randomUUID(),scope,current.get("principal_user_id"),input.userId(),accounts.current(email).id());
        // Explicit principal designation transfers responsibility for this exact scope, with audit.
        jdbc.update("INSERT INTO document_access(work_plan_id,user_id,granted_by) SELECT id,?,? FROM work_plan WHERE scope_id=? ON CONFLICT DO NOTHING",input.userId(),accounts.current(email).id(),scope);
        audit.record(accounts.current(email).id(),"SCOPE_PRINCIPAL_DESIGNATED",scope,input.userId());
    }
}
