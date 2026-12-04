package ec.edu.uta.utaped.planning;

import static ec.edu.uta.utaped.planning.WorkPlanModels.*;
import ec.edu.uta.utaped.audit.AuditService;
import ec.edu.uta.utaped.identity.Accounts;
import java.sql.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class WorkPlanService {
    @org.springframework.beans.factory.annotation.Autowired private DocumentStructures structures;
    private final JdbcTemplate jdbc; private final Accounts accounts; private final AuditService audit;
    private final boolean singlePlan,enforceWindow,legacyCreation; private final ZoneId zone;
    private static final String ORDINARY_ACCESS="""
        g.active AND ((w.scope_id IS NULL AND w.teacher_id=actor.id AND EXISTS
          (SELECT 1 FROM membership m WHERE m.user_id=actor.id AND m.group_id=w.group_id))
        OR (s.active AND EXISTS (SELECT 1 FROM scope_member m WHERE m.scope_id=s.id AND m.user_id=actor.id AND m.active)
          AND EXISTS (SELECT 1 FROM document_access da WHERE da.work_plan_id=w.id AND da.user_id=actor.id))
        OR EXISTS (SELECT 1 FROM document_review r JOIN review_task t ON t.review_id=r.id
          WHERE r.work_plan_id=w.id AND t.actor_id=actor.id AND t.status IN ('ACTIVE','COMPLETED','RETURNED'))
        OR EXISTS (SELECT 1 FROM document_review r JOIN review_task t ON t.review_id=r.id JOIN work_plan report ON report.id=r.work_plan_id
          WHERE report.base_plan_id=w.id AND t.actor_id=actor.id AND t.status IN ('ACTIVE','COMPLETED','RETURNED')))
        """;
    private static final String HISTORY_ACCESS="""
        EXISTS(SELECT 1 FROM position_assignment ha JOIN institutional_position hp ON hp.id=ha.position_id AND hp.active AND hp.can_view_history
          JOIN academic_period active_period ON active_period.id=ha.period_id AND active_period.status='ACTIVE'
          WHERE ha.user_id=actor.id AND (ha.career_id IS NULL OR ha.career_id=s.career_id))
        """;
    public static final String ACCESS="g.active AND ((w.discarded AND actor.system_role='ADMIN') OR (NOT w.discarded AND (((SELECT status FROM academic_period access_period WHERE id=w.period_id)<>'CLOSED' AND ("+ORDINARY_ACCESS+")) OR ((SELECT status FROM academic_period access_period WHERE id=w.period_id)='CLOSED' AND ("+HISTORY_ACCESS+")))))";
    private static final String SELECT="""
        SELECT w.*,COALESCE(s.principal_user_id,w.teacher_id) AS responsible_id,u.display_name AS teacher_name,
          g.name AS group_name,p.name AS period_name,p.status AS period_status,p.preparation_starts_on,p.preparation_ends_on,p.starts_on,p.ends_on,
          GREATEST(p.preparation_ends_on,s.preparation_extended_until) AS preparation_effective_ends_on,
          (actor.id=COALESCE(s.principal_user_id,w.teacher_id)) AS is_editor,
          EXISTS(SELECT 1 FROM signed_document_artifact sig JOIN document_artifact a ON a.id=sig.artifact_id WHERE sig.work_plan_id=w.id AND sig.cancelled_at IS NULL AND a.source_row_version=w.row_version) AS authors_locked
        FROM work_plan w JOIN app_user actor ON actor.id=?
        JOIN institutional_group g ON g.id=w.group_id JOIN academic_period p ON p.id=w.period_id
        LEFT JOIN organizational_scope s ON s.id=w.scope_id
        JOIN app_user u ON u.id=COALESCE(s.principal_user_id,w.teacher_id)
        WHERE
        """+ACCESS;
    private final DocumentTemplateService templateService;
    public WorkPlanService(JdbcTemplate jdbc,Accounts accounts,AuditService audit,DocumentTemplateService templateService,
        @Value("${app.planning.single-plan-per-scope:false}") boolean singlePlan,
        @Value("${app.planning.enforce-preparation-window:true}") boolean enforceWindow,
        @Value("${app.planning.time-zone:America/Guayaquil}") String zone,
        @Value("${app.planning.allow-legacy-creation:false}") boolean legacyCreation) {
        this.jdbc=jdbc;this.accounts=accounts;this.audit=audit;this.templateService=templateService;this.singlePlan=singlePlan;this.enforceWindow=enforceWindow;this.zone=ZoneId.of(zone);this.legacyCreation=legacyCreation;
    }
    public LocalDate today() { return LocalDate.now(zone); }
    private boolean within(LocalDate start,LocalDate end) { var today=LocalDate.now(zone);return !today.isBefore(start)&&!today.isAfter(end); }
    private boolean editable(ResultSet rs) throws SQLException {
        return readOnlyReason(rs)==null;
    }
    private String readOnlyReason(ResultSet rs) throws SQLException {
        if(rs.getObject("archived_at")!=null) return "ARCHIVED";
        if(!rs.getString("period_status").equals("ACTIVE")) return "PERIOD_CLOSED";
        if(!rs.getBoolean("is_editor")) return "NOT_PRINCIPAL";
        if(rs.getString("document_state").equals("IN_REVIEW")) return "IN_REVIEW";
        if(rs.getString("document_state").equals("APPROVED")) return "APPROVED";
        if(!rs.getString("document_state").equals("DRAFT")) return "DOCUMENT_LOCKED";
        if(rs.getBoolean("authors_locked")) return "SIGNED";
        if(enforceWindow) {
            boolean plan=rs.getString("document_type").equals("T1");
            var start=rs.getObject(plan?"preparation_starts_on":"starts_on",LocalDate.class);
            var end=rs.getObject(plan?"preparation_effective_ends_on":"ends_on",LocalDate.class);
            if(today().isBefore(start)) return plan?"PREPARATION_NOT_STARTED":"PERIOD_NOT_STARTED";
            if(today().isAfter(end)) return plan?"PREPARATION_ENDED":"PERIOD_ENDED";
        }
        return null;
    }
    private boolean canManage(ResultSet rs) throws SQLException {
        return rs.getBoolean("is_editor")&&!rs.getBoolean("authors_locked")&&rs.getString("period_status").equals("ACTIVE");
    }
    private Plan map(ResultSet rs,int index) throws SQLException {
        return new Plan(rs.getObject("id",UUID.class),rs.getObject("responsible_id",UUID.class),rs.getString("teacher_name"),rs.getObject("group_id",UUID.class),rs.getString("group_name"),
            rs.getObject("period_id",UUID.class),rs.getString("period_name"),rs.getString("title"),rs.getString("institutional_unit"),rs.getString("career"),rs.getString("justification"),rs.getString("objective"),
            rs.getString("document_state"),rs.getString("formal_version"),rs.getLong("row_version"),rs.getObject("preparation_date",LocalDate.class),
            rs.getObject("created_at",OffsetDateTime.class),rs.getObject("updated_at",OffsetDateTime.class),editable(rs),rs.getObject("scope_id",UUID.class),rs.getObject("created_by",UUID.class),rs.getInt("review_round"),rs.getObject("archived_at",OffsetDateTime.class),rs.getString("document_type"),rs.getObject("base_plan_id",UUID.class),canManage(rs),rs.getString("institutional_unit_type"),readOnlyReason(rs));
    }
    public Options options(String email) {
        var actor=accounts.current(email);
        var scopes=jdbc.query("""
            SELECT s.id,s.group_id,s.period_id,iu.name AS unit_name,iu.unit_type,g.name AS group_name,p.name AS period_name,c.name AS career_name,
              (s.principal_user_id=? AND p.status='ACTIVE') AS is_principal,p.preparation_starts_on,GREATEST(p.preparation_ends_on,s.preparation_extended_until) AS preparation_ends_on,
              NOT EXISTS (SELECT 1 FROM work_plan w WHERE w.scope_id=s.id AND (w.archived_at IS NULL OR w.document_state='APPROVED') AND w.document_type='T1' AND w.document_variant='GENERAL') AS available
            FROM organizational_scope s JOIN institutional_unit iu ON iu.id=s.institutional_unit_id AND iu.active JOIN scope_member m ON m.scope_id=s.id AND m.user_id=? AND m.active
            JOIN institutional_group g ON g.id=s.group_id AND g.active JOIN academic_period p ON p.id=s.period_id
            LEFT JOIN academic_career c ON c.id=s.career_id WHERE s.active AND (c.id IS NULL OR c.active)
            ORDER BY p.starts_on DESC,g.name,c.name
            """,(rs,n)->new ScopeOption(rs.getObject("id",UUID.class),rs.getObject("group_id",UUID.class),rs.getObject("period_id",UUID.class),rs.getString("group_name"),rs.getString("period_name"),rs.getString("career_name"),
                rs.getBoolean("is_principal")&&rs.getBoolean("available")&&(!enforceWindow||within(rs.getObject("preparation_starts_on",LocalDate.class),rs.getObject("preparation_ends_on",LocalDate.class))),DocumentTitles.plan(rs.getString("group_name")),rs.getString("unit_name"),rs.getString("unit_type"),rs.getBoolean("is_principal")&&(!enforceWindow||within(rs.getObject("preparation_starts_on",LocalDate.class),rs.getObject("preparation_ends_on",LocalDate.class)))),actor.id(),actor.id());
        var groups=jdbc.query("SELECT g.id,g.name FROM membership m JOIN institutional_group g ON g.id=m.group_id WHERE m.user_id=? AND g.active ORDER BY g.name",(rs,n)->new GroupOption(rs.getObject("id",UUID.class),rs.getString("name")),actor.id());
        var periods=jdbc.query("SELECT id,name,status,status='ACTIVE' AND (now() at time zone 'America/Guayaquil')::date BETWEEN starts_on AND ends_on AS is_current,preparation_starts_on,preparation_ends_on FROM academic_period ORDER BY starts_on DESC",(rs,n)-> {
            var start=rs.getObject("preparation_starts_on",LocalDate.class);var end=rs.getObject("preparation_ends_on",LocalDate.class);
            return new PeriodOption(rs.getObject("id",UUID.class),rs.getString("name"),start,end,rs.getString("status").equals("ACTIVE")&&(!enforceWindow||within(start,end)),rs.getString("status"),rs.getBoolean("is_current"));
        });
        boolean derived=jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM work_plan w JOIN organizational_scope s ON s.id=w.scope_id JOIN institutional_group g ON g.id=w.group_id JOIN academic_period p ON p.id=w.period_id WHERE s.principal_user_id=? AND s.active AND g.active AND w.document_type='T1' AND w.document_state='APPROVED' AND w.archived_at IS NULL AND p.status='ACTIVE' AND ? BETWEEN p.starts_on AND p.ends_on)",Boolean.class,actor.id(),today());
        return new Options(groups,periods,true,enforceWindow,scopes,templateService.getJustificationOrDefault("T1"),derived);
    }
    public Plan get(UUID targetDocId,String email) {
        return jdbc.query(SELECT+" AND w.id=?",this::map,accounts.current(email).id(),targetDocId).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Documento no disponible."));
    }
    public Plan lock(UUID targetDocId,String email) {
        var initial=get(targetDocId,email);
        new ec.edu.uta.utaped.institution.PeriodGuard(jdbc).writable(initial.periodId());
        if(initial.scopeId()!=null) {
            jdbc.queryForList("SELECT id FROM organizational_scope WHERE id=? FOR SHARE",initial.scopeId());
            jdbc.queryForList("SELECT user_id FROM scope_member WHERE scope_id=? AND user_id=? FOR SHARE",initial.scopeId(),accounts.current(email).id());
        }
        jdbc.queryForList("SELECT id FROM work_plan WHERE id=? FOR UPDATE",targetDocId);
        return get(targetDocId,email);
    }
    public Page list(String email,int page,int size,UUID groupId,UUID periodId,String query) {
        return list(email,page,size,groupId,periodId,query,"UPDATED_DESC");
    }
    public Page list(String email,int page,int size,UUID groupId,UUID periodId,String query,String sort) {
        return list(email,page,size,groupId,periodId,query,sort,"",false);
    }
    public Page list(String email,int page,int size,UUID groupId,UUID periodId,String query,String sort,String state) {
        return list(email,page,size,groupId,periodId,query,sort,state,false);
    }
    @Transactional(readOnly=true)
    public Page recent(String email,UUID groupId,UUID periodId) {
        return list(email,0,5,groupId,periodId,"","UPDATED_DESC","",true);
    }
    /** Visible state bucket used by the document list filter; archived wins over the workflow state. */
    private static final String STATE_BUCKET="CASE WHEN w.archived_at IS NOT NULL THEN 'ARCHIVED' WHEN w.document_state='DRAFT' THEN 'DRAFT' WHEN w.document_state='APPROVED' THEN 'APPROVED' ELSE 'IN_REVIEW' END";
    private static final java.util.Set<String> STATES=java.util.Set.of("","DRAFT","IN_REVIEW","APPROVED","ARCHIVED");
    private Page list(String email,int page,int size,UUID groupId,UUID periodId,String query,String sort,String state,boolean currentOnly) {
        if(!STATES.contains(state)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Seleccione un estado válido.");
        String order=switch(sort) {
            case "UPDATED_DESC" -> "w.updated_at DESC,w.id";
            case "UPDATED_ASC" -> "w.updated_at ASC,w.id";
            case "TITLE_ASC" -> "lower(w.title) ASC,w.id";
            case "TITLE_DESC" -> "lower(w.title) DESC,w.id";
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Seleccione un orden válido.");
        };
        var actor=accounts.current(email);
        String filters=" AND (?::uuid IS NULL OR w.group_id=?::uuid) AND (?::uuid IS NULL OR w.period_id=?::uuid) AND position(lower(?) in lower(w.title))>0";
        if(currentOnly) filters+=" AND NOT w.discarded AND w.archived_at IS NULL";
        Object[] args={actor.id(),groupId,groupId,periodId,periodId,query};
        // Counts ignore the state filter so every chip shows how many documents it would list.
        var counts=new java.util.LinkedHashMap<String,Long>();
        jdbc.query("SELECT "+STATE_BUCKET+" AS bucket,count(*) AS total FROM ("+SELECT+filters+") w GROUP BY 1",rs->{counts.put(rs.getString("bucket"),rs.getLong("total"));},args);
        filters+=" AND (?='' OR "+STATE_BUCKET+"=?)";
        args=new Object[]{actor.id(),groupId,groupId,periodId,periodId,query,state,state};
        long total=jdbc.queryForObject("SELECT count(*) FROM ("+SELECT+filters+") plans",Long.class,args);
        var items=jdbc.query(SELECT+filters+" ORDER BY "+order+" LIMIT ? OFFSET ?",(rs,n)->new Summary(rs.getObject("id",UUID.class),rs.getString("title"),rs.getString("group_name"),rs.getString("period_name"),rs.getString("document_state"),rs.getString("formal_version"),rs.getObject("updated_at",OffsetDateTime.class),editable(rs),rs.getString("document_type"),rs.getObject("archived_at",OffsetDateTime.class),canManage(rs),rs.getLong("row_version")),actor.id(),groupId,groupId,periodId,periodId,query,state,state,size,(long)page*size);
        return new Page(items,total,page,size,counts);
    }
    @Transactional public Plan create(String email,Create data) {
        String requestedTitle=Objects.toString(data.title(),"").trim();
        new ec.edu.uta.utaped.institution.PeriodGuard(jdbc).writable(data.periodId());
        var actor=accounts.current(email);jdbc.queryForList("SELECT id FROM app_user WHERE id=? FOR UPDATE",actor.id());
        var existing=jdbc.queryForList("SELECT id,group_id,period_id,scope_id,creation_title,document_variant FROM work_plan WHERE created_by=? AND request_key=?",actor.id(),data.requestKey());
        if(!existing.isEmpty()) {
            var prior=existing.getFirst();
            if(!prior.get("document_variant").equals(data.eventVariant()?"EVENT":"GENERAL")||!prior.get("group_id").equals(data.groupId())||!prior.get("period_id").equals(data.periodId())||!Objects.equals(prior.get("scope_id"),data.scopeId())||!prior.get("creation_title").equals(requestedTitle)) throw new ResponseStatusException(HttpStatus.CONFLICT,"La solicitud ya fue utilizada para otro documento.");
            return get((UUID)prior.get("id"),email);
        }
        String career="",unitName=ec.edu.uta.utaped.institution.InstitutionalNames.FISEI,unitType="ACADEMIC";
        if(data.scopeId()!=null) {
            var scopes=jdbc.queryForList("""
                SELECT s.*,c.name AS career_name,iu.name AS unit_name,iu.unit_type FROM organizational_scope s JOIN institutional_unit iu ON iu.id=s.institutional_unit_id AND iu.active
                JOIN institutional_group g ON g.id=s.group_id AND g.active LEFT JOIN academic_career c ON c.id=s.career_id
                WHERE s.id=? AND s.active AND (c.id IS NULL OR c.active) FOR UPDATE OF s
                """,data.scopeId());
            if(scopes.isEmpty()) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Comisión no disponible.");
            var scope=scopes.getFirst();
            if(!data.groupId().equals(scope.get("group_id"))||!data.periodId().equals(scope.get("period_id"))||!actor.id().equals(scope.get("principal_user_id"))||jdbc.queryForObject("SELECT count(*) FROM scope_member WHERE scope_id=? AND user_id=? AND active",Integer.class,data.scopeId(),actor.id())==0) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Solo el responsable principal puede crear el Plan de su comisión.");
            if(jdbc.queryForObject("SELECT count(*) FROM work_plan WHERE scope_id=? AND (archived_at IS NULL OR document_state='APPROVED') AND document_type='T1' AND document_variant='GENERAL'",Integer.class,data.scopeId())>0 && !data.eventVariant()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Ya existe un Plan activo en esta comisión, carrera y período.");
            career=Objects.toString(scope.get("career_name"),"");unitName=(String)scope.get("unit_name");unitType=(String)scope.get("unit_type");
        } else {
            if(!legacyCreation) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Seleccione una comisión con responsable principal asignado.");
            if(jdbc.queryForObject("SELECT count(*) FROM membership m JOIN institutional_group g ON g.id=m.group_id WHERE m.user_id=? AND m.group_id=? AND g.active",Integer.class,actor.id(),data.groupId())==0) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Solo puede crear un Plan en sus comisiones activas.");
            if(singlePlan&&!data.eventVariant()&&jdbc.queryForObject("SELECT count(*) FROM work_plan WHERE teacher_id=? AND group_id=? AND period_id=? AND archived_at IS NULL AND document_variant='GENERAL'",Integer.class,actor.id(),data.groupId(),data.periodId())>0) throw new ResponseStatusException(HttpStatus.CONFLICT,"Ya existe un Plan para esta comisión anterior.");
        }
        requireWindow(data.periodId(),data.scopeId());UUID id=UUID.randomUUID();
        if(data.scopeId()==null && requestedTitle.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Indique un título para el documento anterior.");
        String title=requestedTitle.isBlank()?DocumentTitles.plan(jdbc.queryForObject("SELECT name FROM institutional_group WHERE id=?",String.class,data.groupId())):requestedTitle;
        jdbc.update("INSERT INTO work_plan(id,teacher_id,created_by,scope_id,group_id,period_id,request_key,title,creation_title,preparation_date,institutional_unit,career,justification,document_variant) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",id,actor.id(),actor.id(),data.scopeId(),data.groupId(),data.periodId(),data.requestKey(),title,requestedTitle,LocalDate.now(zone),unitName,career,templateService.getJustificationOrDefault("T1"),data.eventVariant()?"EVENT":"GENERAL");
        jdbc.update("UPDATE work_plan SET institutional_unit_type=? WHERE id=?",unitType,id);
        if(data.scopeId()!=null) jdbc.update("INSERT INTO document_access(work_plan_id,user_id,granted_by) SELECT ?,user_id,? FROM scope_member WHERE scope_id=? AND active",id,actor.id(),data.scopeId());
        if(data.eventVariant()) jdbc.update("INSERT INTO event_document(work_plan_id,data) VALUES (?,?::jsonb)",id,tools.jackson.databind.json.JsonMapper.builder().build().writeValueAsString(EventDocuments.empty()));
        structures.initialize(id,"T1");audit.record(actor.id(),"WORK_PLAN_CREATED",id);return get(id,email);
    }
    public boolean signatureWindowOpen(UUID doc,String email) {
        var plan=get(doc,email);
        var dates=jdbc.queryForMap("SELECT p.status,p.starts_on,p.ends_on,p.preparation_starts_on,GREATEST(p.preparation_ends_on,s.preparation_extended_until) AS preparation_ends_on FROM academic_period p LEFT JOIN organizational_scope s ON s.id=? WHERE p.id=?",plan.scopeId(),plan.periodId());
        String from=plan.documentType().equals("T1")?"preparation_starts_on":"starts_on",to=plan.documentType().equals("T1")?"preparation_ends_on":"ends_on";
        return "ACTIVE".equals(dates.get("status")) && plan.archivedAt()==null && plan.documentState().equals("DRAFT") && (!enforceWindow||within(((java.sql.Date)dates.get(from)).toLocalDate(),((java.sql.Date)dates.get(to)).toLocalDate()));
    }
    private void requireWindow(UUID periodId,UUID scopeId) {
        var dates=jdbc.query("SELECT p.preparation_starts_on,GREATEST(p.preparation_ends_on,s.preparation_extended_until) FROM academic_period p LEFT JOIN organizational_scope s ON s.id=? WHERE p.id=?",(rs,n)->new LocalDate[]{rs.getObject(1,LocalDate.class),rs.getObject(2,LocalDate.class)},scopeId,periodId);
        if(dates.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Seleccione un período válido.");
        if(enforceWindow&&!within(dates.getFirst()[0],dates.getFirst()[1])) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"La ventana de elaboración del período está cerrada.");
    }
    @Transactional public Plan update(UUID targetDocId,String email,Update data) {
        var plan=lock(targetDocId,email);
        if(!plan.editable()) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"El documento está en modo de solo lectura.");
        if(!plan.documentType().equals("T1")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Edite el Informe desde su propio formulario.");
        if(plan.scopeId()!=null&&(!data.career().trim().equals(plan.career())||!data.institutionalUnit().trim().equals(plan.institutionalUnit()))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"La carrera y unidad institucional derivan de la comisión; no se editan como texto libre.");
        if(plan.scopeId()==null && (!data.institutionalUnit().trim().equals(plan.institutionalUnit()) || !data.career().trim().equals(plan.career()))) {
            var units=jdbc.queryForList("SELECT id,unit_type FROM institutional_unit WHERE name=? AND active",data.institutionalUnit().trim());
            if(units.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Seleccione una unidad del catálogo activo.");
            var unit=units.getFirst();
            if(!data.career().isBlank() && (!unit.get("unit_type").equals("ACADEMIC") || jdbc.queryForObject("SELECT count(*) FROM academic_career WHERE name=? AND institutional_unit_id=? AND active",Integer.class,data.career().trim(),unit.get("id"))==0)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Seleccione una carrera de la unidad académica.");
            jdbc.update("UPDATE work_plan SET institutional_unit_type=? WHERE id=?",unit.get("unit_type"),targetDocId);
        }
        int changed=jdbc.update("UPDATE work_plan SET title=?,institutional_unit=?,career=?,justification=?,objective=?,row_version=row_version+1,updated_at=now() WHERE id=? AND row_version=? AND document_state='DRAFT'",data.title().trim(),data.institutionalUnit().trim(),data.career().trim(),data.justification(),data.objective(),targetDocId,data.rowVersion());
        if(changed==0) throw new ResponseStatusException(HttpStatus.CONFLICT,"El documento cambió en otra sesión. Recargue la versión actual antes de guardar.");
        audit.record(accounts.current(email).id(),"WORK_PLAN_DRAFT_SAVED",targetDocId);return get(targetDocId,email);
    }
}
