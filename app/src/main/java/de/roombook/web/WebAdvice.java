package de.roombook.web;

import de.roombook.security.AppUserPrincipal;
import de.roombook.service.ForbiddenException;
import de.roombook.service.NotFoundException;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ModelAttribute;

@ControllerAdvice(basePackages = "de.roombook.web")
public class WebAdvice {

    @ModelAttribute("currentUser")
    public AppUserPrincipal currentUser(@AuthenticationPrincipal AppUserPrincipal p) {
        return p;
    }

    @ExceptionHandler(NotFoundException.class)
    public String notFound(NotFoundException e, Model model, HttpServletResponse res) {
        res.setStatus(404);
        model.addAttribute("status", 404);
        model.addAttribute("message", e.getMessage());
        return "error";
    }

    @ExceptionHandler(de.roombook.service.BusinessException.class)
    public String business(de.roombook.service.BusinessException e, Model model, HttpServletResponse res) {
        res.setStatus(400);
        model.addAttribute("status", 400);
        model.addAttribute("message", String.join(" ", e.getMessages()));
        return "error";
    }

    @ExceptionHandler(ForbiddenException.class)
    public String forbidden(ForbiddenException e, Model model, HttpServletResponse res) {
        res.setStatus(403);
        model.addAttribute("status", 403);
        model.addAttribute("message", e.getMessage());
        return "error";
    }
}
