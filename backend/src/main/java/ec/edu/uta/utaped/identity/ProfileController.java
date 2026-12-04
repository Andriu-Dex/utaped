package ec.edu.uta.utaped.identity;

import java.security.Principal;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Read-only summary of the signed-in account's own functions, scopes and positions. */
@RestController
@RequestMapping("/api/auth")
public class ProfileController {
    public record Capabilities(boolean elaborate, boolean review, boolean validate, boolean approve) {}
    public record Scope(String groupName, String careerName, String periodName, String role, String positionLabel) {}
    public record Position(String name, String careerName, String periodName) {}
    public record Profile(Capabilities capabilities, List<Scope> scopes, List<Position> positions) {}

    private final JdbcTemplate jdbc;
    private final Accounts accounts;
    public ProfileController(JdbcTemplate jdbc, Accounts accounts) { this.jdbc=jdbc; this.accounts=accounts; }

    @Transactional(readOnly=true)
    @GetMapping("/profile") public Profile profile(Principal principal) {
        var id=accounts.current(principal.getName()).id();
        var capabilities=jdbc.queryForObject("SELECT can_elaborate,can_review,can_validate,can_approve FROM app_user WHERE id=?",
            (rs,n)->new Capabilities(rs.getBoolean(1),rs.getBoolean(2),rs.getBoolean(3),rs.getBoolean(4)),id);
        // Principal responsibility and plain membership of active scopes in periods that are not closed.
        var scopes=jdbc.query("""
            SELECT g.name AS group_name,c.name AS career_name,p.name AS period_name,
              CASE WHEN s.principal_user_id=? THEN 'PRINCIPAL' ELSE m.membership_role END AS role,COALESCE(m.position_label,'') AS position_label
            FROM organizational_scope s
            JOIN institutional_group g ON g.id=s.group_id JOIN academic_period p ON p.id=s.period_id
            LEFT JOIN academic_career c ON c.id=s.career_id
            LEFT JOIN scope_member m ON m.scope_id=s.id AND m.user_id=? AND m.active
            WHERE s.active AND p.status='ACTIVE' AND (s.principal_user_id=? OR m.user_id IS NOT NULL)
            ORDER BY p.starts_on DESC,g.name,c.name NULLS FIRST
            """,(rs,n)->new Scope(rs.getString("group_name"),rs.getString("career_name"),rs.getString("period_name"),rs.getString("role"),rs.getString("position_label")),id,id,id);
        var positions=jdbc.query("""
            SELECT ip.name,c.name AS career_name,p.name AS period_name FROM position_assignment a
            JOIN institutional_position ip ON ip.id=a.position_id JOIN academic_period p ON p.id=a.period_id
            LEFT JOIN academic_career c ON c.id=a.career_id
            WHERE a.user_id=? AND p.status='ACTIVE' ORDER BY p.starts_on DESC,ip.name
            """,(rs,n)->new Position(rs.getString("name"),rs.getString("career_name"),rs.getString("period_name")),id);
        return new Profile(capabilities,scopes,positions);
    }
}
