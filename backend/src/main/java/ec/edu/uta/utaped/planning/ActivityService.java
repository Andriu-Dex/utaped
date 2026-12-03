package ec.edu.uta.utaped.planning;

import static ec.edu.uta.utaped.planning.ActivityModels.*;
import ec.edu.uta.utaped.audit.AuditService;
import ec.edu.uta.utaped.identity.Accounts;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

@Service
public class ActivityService {
    private final JdbcTemplate jdbc;
    private final WorkPlanService plans;
    private final Accounts accounts;
    private final AuditService audit;
    private final JsonMapper json=JsonMapper.builder().build();
    public ActivityService(JdbcTemplate jdbc,WorkPlanService plans,Accounts accounts,AuditService audit) {
        this.jdbc=jdbc;this.plans=plans;this.accounts=accounts;this.audit=audit;
    }
    private ResponseStatusException invalid(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST,message); }
    public List<Catalog> catalogs() { return jdbc.query("SELECT * FROM planning_catalog ORDER BY kind,label",(rs,n)->new Catalog(rs.getObject("id",UUID.class),rs.getString("kind"),rs.getString("label"),rs.getBoolean("active"),rs.getString("evidence_kind"))); }
    public List<Definition> definitions(UUID groupId) {
        return jdbc.query("SELECT * FROM activity_catalog WHERE group_id=? ORDER BY mandatory DESC,title,id",(rs,n)->new Definition(rs.getObject("id",UUID.class),groupId,rs.getString("title"),rs.getString("category"),rs.getBoolean("mandatory"),rs.getBoolean("active"),rs.getString("context")==null?null:json.readValue(rs.getString("context"),Context.class)),groupId);
    }
    public List<Holiday> holidays() { return jdbc.query("SELECT * FROM planning_holiday ORDER BY holiday_date",(rs,n)->new Holiday(rs.getObject("holiday_date",LocalDate.class),rs.getString("label"),rs.getString("source_url"))); }
    public Matrix get(UUID targetDocId,String email) {
        var plan=plans.get(targetDocId,email);
        var stored=jdbc.queryForList("SELECT source,activities::text FROM work_plan_matrix WHERE work_plan_id=?",targetDocId);
        String source=stored.isEmpty()?"":(String)stored.getFirst().get("source");
        List<Activity> rows=new ArrayList<>();
        if(!stored.isEmpty()) rows.addAll(Arrays.asList(json.readValue((String)stored.getFirst().get("activities"),Activity[].class)));
        var period=jdbc.queryForMap("SELECT starts_on,ends_on,restrict_holiday_endpoints FROM academic_period WHERE id=?",plan.periodId());
        var scope=plan.scopeId()==null?null:jdbc.queryForObject("SELECT career_id FROM organizational_scope WHERE id=?",UUID.class,plan.scopeId());
        var definitions=definitions(plan.groupId()).stream().filter(d->applicable(d.context(),plan.periodId(),scope,((java.sql.Date)period.get("starts_on")).toLocalDate(),((java.sql.Date)period.get("ends_on")).toLocalDate())).toList();
        // Required entries are materialized for editing; saved snapshots are never rebuilt from the catalog.
        for(var d:definitions) if(plan.documentType().equals("T1") && plan.editable() && d.active() && d.mandatory() && rows.stream().noneMatch(a->d.id().equals(a.catalogId())))
            rows.add(new Activity(d.id(),d.id(),d.title(),d.category(),true,null,null,List.of(),false,List.of(),List.of(),d.context()));
        var members=plan.scopeId()==null
            ?jdbc.query("SELECT u.id,u.display_name FROM membership m JOIN app_user u ON u.id=m.user_id WHERE m.group_id=? AND u.active ORDER BY u.display_name,u.id",(rs,n)->new Member(rs.getObject("id",UUID.class),rs.getString("display_name")),plan.groupId())
            :jdbc.query("SELECT u.id,u.display_name FROM scope_member m JOIN app_user u ON u.id=m.user_id WHERE m.scope_id=? AND m.active AND u.active ORDER BY u.display_name,u.id",(rs,n)->new Member(rs.getObject("id",UUID.class),rs.getString("display_name")),plan.scopeId());
        String label=jdbc.queryForObject("SELECT collective_label FROM institutional_group WHERE id=?",String.class,plan.groupId());
        return new Matrix(plan.rowVersion(),source,plan.groupName(),label,plan.editable(),plan.readOnlyReason(),((java.sql.Date)period.get("starts_on")).toLocalDate(),((java.sql.Date)period.get("ends_on")).toLocalDate(),(boolean)period.get("restrict_holiday_endpoints"),rows,definitions,catalogs(),members,holidays(),jdbc.queryForObject("SELECT matrix_note FROM work_plan WHERE id=?",String.class,targetDocId));
    }
    private boolean applicable(Context context,UUID period,UUID career,LocalDate starts,LocalDate ends) {
        return context==null || (context.periodId()==null || context.periodId().equals(period))
            && (context.careerId()==null || context.careerId().equals(career))
            && (context.sourceYear()==null || context.sourceYear()>=starts.getYear() && context.sourceYear()<=ends.getYear());
    }
    private List<Choice> choices(List<Choice> incoming,List<Choice> old,List<Catalog> catalog,String kind) {
        var result=new ArrayList<Choice>();var selected=new HashSet<UUID>();boolean other=false;
        for(var choice:incoming) {
            if(choice.catalogId()==null) {
                if(other || choice.other()==null || choice.other().isBlank()) throw invalid("Otro requiere una descripción no vacía y no puede repetirse.");
                other=true;result.add(new Choice(null,choice.other().trim(),choice.other().trim()));
            } else {
                if(!selected.add(choice.catalogId())) throw invalid("No repita elementos del catálogo.");
                var previous=old.stream().filter(c->choice.catalogId().equals(c.catalogId())).findFirst();
                if(previous.isPresent()) { result.add(previous.get());continue; }
                var entry=catalog.stream().filter(c->c.id().equals(choice.catalogId()) && c.kind().equals(kind) && c.active()).findFirst().orElseThrow(()->invalid("Seleccione un elemento activo del catálogo correspondiente."));
                result.add(new Choice(entry.id(),null,entry.label(),entry.evidenceKind()));
            }
        }
        return result;
    }
    @Transactional public Matrix save(UUID targetDocId,String email,Save input) {
        // Lock the document aggregate: metadata and matrix share one concurrency token.
        plans.lock(targetDocId,email);
        var current=get(targetDocId,email);
        if(!plans.get(targetDocId,email).documentType().equals("T1")) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Las actividades del Informe se conservan desde el Plan aprobado.");
        if(!current.editable()) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"El documento está en modo de solo lectura.");
        if(current.rowVersion()!=input.rowVersion()) throw new ResponseStatusException(HttpStatus.CONFLICT,"El documento cambió en otra sesión. Recargue antes de guardar la matriz.");
        var recovery=jdbc.queryForList("SELECT revision FROM work_plan_matrix_recovery WHERE work_plan_id=? AND user_id=?",Long.class,targetDocId,accounts.current(email).id());
        if(!recovery.isEmpty() && !Objects.equals(recovery.getFirst(),input.recoveryRevision())) throw new ResponseStatusException(HttpStatus.CONFLICT,"El borrador de recuperación cambió en otra sesión.");
        Set<UUID> memberIds=new HashSet<>();current.members().forEach(m->memberIds.add(m.id()));
        Set<UUID> required=new HashSet<>();current.activities().stream().filter(Activity::mandatory).forEach(a->required.add(a.catalogId()));
        var result=new ArrayList<Activity>();var rowIds=new HashSet<UUID>();var catalogIds=new HashSet<UUID>();
        for(var row:input.activities()) {
            if(!rowIds.add(row.id())) throw invalid("No repita identificadores de actividad.");
            var previous=current.activities().stream().filter(a->a.id().equals(row.id())).findFirst();
            if(previous.isPresent() && !Objects.equals(previous.get().catalogId(),row.catalogId())) throw invalid("No cambie el origen de una actividad guardada.");
            String title=row.title().trim(),category=row.category();boolean mandatory=false;Context context=previous.map(Activity::context).orElse(null);
            if(row.catalogId()!=null) {
                if(!catalogIds.add(row.catalogId())) throw invalid("Una actividad del catálogo solo puede seleccionarse una vez.");
                var prior=current.activities().stream().filter(a->row.catalogId().equals(a.catalogId())).findFirst();
                if(prior.isPresent()) { title=prior.get().title();category=prior.get().category();mandatory=prior.get().mandatory();context=prior.get().context(); }
                else {
                    var d=current.definitions().stream().filter(a->a.id().equals(row.catalogId()) && a.active()).findFirst().orElseThrow(()->invalid("Actividad no disponible para esta comisión."));
                    title=d.title();category=d.category();mandatory=d.mandatory();context=d.context();
                }
            } else if(!category.equals("OTHER")) throw invalid("Las actividades libres deben clasificarse como Otra.");
            if(row.startsOn().isAfter(row.endsOn()) || row.startsOn().isBefore(current.periodStartsOn()) || row.endsOn().isAfter(current.periodEndsOn())) throw invalid("Las fechas deben estar ordenadas y dentro del período.");
            if(current.restrictHolidayEndpoints() && current.holidays().stream().anyMatch(h->h.date().equals(row.startsOn()) || h.date().equals(row.endsOn()))) throw invalid("La configuración del período impide iniciar o finalizar en un feriado.");
            var responsible=new HashSet<>(row.responsibleIds());
            if(responsible.size()!=row.responsibleIds().size() || !memberIds.containsAll(responsible)) throw invalid("Seleccione responsables activos de la comisión, sin duplicados.");
            if(row.collective() && (current.collectiveLabel().isBlank() || !responsible.equals(memberIds))) throw invalid("La representación colectiva requiere todos los integrantes y una denominación configurada.");
            var prior=previous.orElse(null);
            result.add(new Activity(row.id(),row.catalogId(),title,category,mandatory,row.startsOn(),row.endsOn(),List.copyOf(row.responsibleIds()),row.collective(),
                choices(row.resources(),prior==null?List.of():prior.resources(),current.catalogs(),"RESOURCE"),choices(row.means(),prior==null?List.of():prior.means(),current.catalogs(),"MEANS"),context));
        }
        if(input.note()!=null && input.note().isBlank()) throw invalid("La nota de la matriz no puede estar vacía.");
        if(input.note()!=null) jdbc.update("UPDATE work_plan SET matrix_note=? WHERE id=?",input.note().strip(),targetDocId);
        if(!catalogIds.containsAll(required)) throw invalid("No puede quitar actividades obligatorias del Plan.");
        jdbc.update("INSERT INTO work_plan_matrix(work_plan_id,source,activities) VALUES (?,?,?::jsonb) ON CONFLICT(work_plan_id) DO UPDATE SET source=excluded.source,activities=excluded.activities",targetDocId,input.source().trim(),json.writeValueAsString(result));
        jdbc.update("UPDATE work_plan SET row_version=row_version+1,updated_at=now() WHERE id=?",targetDocId);
        if(!recovery.isEmpty()) jdbc.update("DELETE FROM work_plan_matrix_recovery WHERE work_plan_id=? AND user_id=? AND revision=?",targetDocId,accounts.current(email).id(),input.recoveryRevision());
        audit.record(accounts.current(email).id(),"WORK_PLAN_MATRIX_SAVED",targetDocId);
        return get(targetDocId,email);
    }
    @Transactional public Catalog saveCatalog(UUID id,CatalogInput input,String email) {
        String evidenceKind=input.evidenceKind()==null?"PDF":input.evidenceKind();
        if(input.kind().equals("RESOURCE")&&!evidenceKind.equals("PDF")) throw invalid("Solo un medio de verificación puede configurarse como recurso externo.");
        if(id==null) { id=UUID.randomUUID();jdbc.update("INSERT INTO planning_catalog(id,kind,label,active,evidence_kind) VALUES (?,?,?,?,?)",id,input.kind(),input.label().trim(),input.active(),evidenceKind); }
        else if(jdbc.update("UPDATE planning_catalog SET label=?,active=?,evidence_kind=? WHERE id=? AND kind=?",input.label().trim(),input.active(),evidenceKind,id,input.kind())==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Elemento no disponible.");
        audit.record(accounts.current(email).id(),"PLANNING_CATALOG_SAVED",id);
        UUID target=id;return catalogs().stream().filter(c->c.id().equals(target)).findFirst().orElseThrow();
    }
    @Transactional public Definition saveDefinition(UUID id,DefinitionInput input,String email) {
        if(input.context()!=null) {
            var context=input.context();
            if(context.periodId()!=null && jdbc.queryForObject("SELECT count(*) FROM academic_period WHERE id=? AND status='ACTIVE'",Integer.class,context.periodId())!=1) throw invalid("Seleccione un período activo.");
            if(context.careerId()!=null && jdbc.queryForObject("SELECT count(*) FROM academic_career WHERE id=? AND active",Integer.class,context.careerId())!=1) throw invalid("Seleccione una carrera activa.");
            if(context.sourceKey()!=null && context.sourceKey().isBlank()) throw invalid("La referencia de origen no puede estar vacía.");
        }
        if(jdbc.queryForObject("SELECT count(*) FROM institutional_group WHERE id=? AND active",Integer.class,input.groupId())==0) throw invalid("Seleccione un grupo activo.");
        if(id==null) { id=UUID.randomUUID();jdbc.update("INSERT INTO activity_catalog(id,group_id,title,category,mandatory,active,context) VALUES (?,?,?,?,?,?,?::jsonb)",id,input.groupId(),input.title().trim(),input.category(),input.mandatory(),input.active(),input.context()==null?null:json.writeValueAsString(input.context())); }
        else if(jdbc.update("UPDATE activity_catalog SET title=?,category=?,mandatory=?,active=?,context=COALESCE(?::jsonb,context) WHERE id=? AND group_id=?",input.title().trim(),input.category(),input.mandatory(),input.active(),input.context()==null?null:json.writeValueAsString(input.context()),id,input.groupId())==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Actividad no disponible.");
        audit.record(accounts.current(email).id(),"ACTIVITY_CATALOG_SAVED",id);
        UUID target=id;return definitions(input.groupId()).stream().filter(d->d.id().equals(target)).findFirst().orElseThrow();
    }
    @Transactional public void label(UUID groupId,Label input,String email) {
        if(jdbc.update("UPDATE institutional_group SET collective_label=?,row_version=row_version+1 WHERE id=?",input.label().trim(),groupId)==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Grupo no disponible.");
        audit.record(accounts.current(email).id(),"GROUP_COLLECTIVE_LABEL_SAVED",groupId);
    }
    @Transactional public void holiday(Holiday input,String email) {
        if(input.sourceUrl()!=null) try { var uri=new java.net.URI(input.sourceUrl());if(!"https".equalsIgnoreCase(uri.getScheme())||uri.getHost()==null||uri.getUserInfo()!=null||input.sourceUrl().chars().anyMatch(c->Character.isWhitespace(c)||Character.isISOControl(c))) throw invalid("Revise la fuente HTTPS del feriado."); } catch(java.net.URISyntaxException error) { throw invalid("Revise la fuente HTTPS del feriado."); }
        jdbc.update("INSERT INTO planning_holiday(holiday_date,label,source_url) VALUES (?,?,?) ON CONFLICT(holiday_date) DO UPDATE SET label=excluded.label,source_url=excluded.source_url",input.date(),input.label().trim(),input.sourceUrl());
        audit.record(accounts.current(email).id(),"HOLIDAY_SAVED",null);
    }
    @Transactional public void deleteHoliday(LocalDate date,String email) {
        jdbc.update("DELETE FROM planning_holiday WHERE holiday_date=?",date);audit.record(accounts.current(email).id(),"HOLIDAY_REMOVED",null);
    }
    @Transactional public void policy(UUID periodId,Policy input,String email) {
        new ec.edu.uta.utaped.institution.PeriodGuard(jdbc).writable(periodId);
        if(jdbc.update("UPDATE academic_period SET restrict_holiday_endpoints=? WHERE id=?",input.enabled(),periodId)==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Período no disponible.");
        audit.record(accounts.current(email).id(),"PERIOD_HOLIDAY_POLICY_SAVED",periodId);
    }
}
