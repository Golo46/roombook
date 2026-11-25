package de.roombook.web;

import de.roombook.domain.Booking;
import de.roombook.security.AppUserPrincipal;
import de.roombook.service.BookingService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.ModelAndView;

import java.util.List;

/** US-02/US-07: zeigt systemseitig stornierte Buchungen beim nächsten Seitenaufruf an. */
@Component
public class NoticeInterceptor implements HandlerInterceptor {
    private final BookingService bookingService;

    public NoticeInterceptor(BookingService bookingService) { this.bookingService = bookingService; }

    @Override
    public void postHandle(HttpServletRequest req, HttpServletResponse res, Object handler, ModelAndView mav) {
        if (mav == null || !"GET".equals(req.getMethod())) return;
        String view = mav.getViewName();
        if (view == null || view.startsWith("redirect:") || view.equals("login")) return;
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AppUserPrincipal p) {
            List<Booking> notices = bookingService.consumeCancellationNotices(p.getId());
            if (!notices.isEmpty()) mav.addObject("cancellationNotices", notices);
        }
    }
}
