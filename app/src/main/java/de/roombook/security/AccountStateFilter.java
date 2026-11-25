package de.roombook.security;

import de.roombook.domain.AppUser;
import de.roombook.repo.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Optional;
import java.util.Set;

/**
 * Gleicht die angemeldete Sitzung bei jeder Anfrage mit dem Konto ab:
 * gesperrte Konten werden sofort abgemeldet, Rollenänderungen greifen sofort,
 * und solange das Initialpasswort nicht geändert wurde, ist nur die Passwortänderung erreichbar.
 */
public class AccountStateFilter extends OncePerRequestFilter {
    private static final Set<String> ALLOWED_WHILE_PW_CHANGE = Set.of("/account/password", "/logout", "/api/me/password");

    private final UserRepository users;

    public AccountStateFilter(UserRepository users) { this.users = users; }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AppUserPrincipal p) {
            Optional<AppUser> current = users.findById(p.getId());
            boolean api = req.getRequestURI().startsWith(req.getContextPath() + "/api/");
            if (current.isEmpty() || !current.get().isActive()) {
                SecurityContextHolder.clearContext();
                HttpSession s = req.getSession(false);
                if (s != null) s.invalidate();
                if (api) {
                    res.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Konto gesperrt");
                } else {
                    res.sendRedirect(req.getContextPath() + "/login?disabled");
                }
                return;
            }
            AppUser u = current.get();
            if (u.getRole() != p.getRole() || u.isMustChangePassword() != p.isMustChangePassword()
                    || !u.getDisplayName().equals(p.getDisplayName())) {
                AppUserPrincipal fresh = new AppUserPrincipal(u);
                var token = new UsernamePasswordAuthenticationToken(fresh, null, fresh.getAuthorities());
                SecurityContext ctx = SecurityContextHolder.createEmptyContext();
                ctx.setAuthentication(token);
                SecurityContextHolder.setContext(ctx);
                HttpSession s = req.getSession(false);
                if (s != null) {
                    s.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, ctx);
                }
                p = fresh;
            }
            String path = req.getRequestURI().substring(req.getContextPath().length());
            if (p.isMustChangePassword() && !ALLOWED_WHILE_PW_CHANGE.contains(path) && !isStatic(path)) {
                if (api) {
                    res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    res.setContentType("application/json;charset=UTF-8");
                    res.getWriter().write("{\"status\":403,\"message\":\"Bitte ändern Sie zuerst Ihr Initialpasswort (POST /api/me/password).\"}");
                } else {
                    res.sendRedirect(req.getContextPath() + "/account/password");
                }
                return;
            }
        }
        chain.doFilter(req, res);
    }

    private static boolean isStatic(String path) {
        return path.startsWith("/css/") || path.equals("/favicon.ico") || path.equals("/error");
    }
}
