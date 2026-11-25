package de.roombook.api;

import de.roombook.service.BusinessException;
import de.roombook.service.ForbiddenException;
import de.roombook.service.NotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.List;

@RestControllerAdvice(basePackages = "de.roombook.api")
public class ApiExceptionHandler {

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiDtos.ErrorDto> business(BusinessException e) {
        HttpStatus s = e.isConflict() ? HttpStatus.CONFLICT : HttpStatus.UNPROCESSABLE_ENTITY;
        return body(s, e.getMessages());
    }

    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<ApiDtos.ErrorDto> notFound(NotFoundException e) {
        return body(HttpStatus.NOT_FOUND, List.of(e.getMessage()));
    }

    @ExceptionHandler({ForbiddenException.class, AccessDeniedException.class})
    public ResponseEntity<ApiDtos.ErrorDto> forbidden(RuntimeException e) {
        String msg = e instanceof ForbiddenException ? e.getMessage() : "Für diese Aktion fehlt Ihnen die Berechtigung.";
        return body(HttpStatus.FORBIDDEN, List.of(msg));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiDtos.ErrorDto> unreadable(HttpMessageNotReadableException e) {
        return body(HttpStatus.BAD_REQUEST, List.of(
                "Die Anfrage enthält ungültige Daten. Datum bitte als JJJJ-MM-TT, Uhrzeit als HH:MM angeben."));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiDtos.ErrorDto> mismatch(MethodArgumentTypeMismatchException e) {
        return body(HttpStatus.BAD_REQUEST, List.of("Ungültiger Wert für den Parameter „" + e.getName() + "“."));
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ApiDtos.ErrorDto> missing(MissingServletRequestParameterException e) {
        return body(HttpStatus.BAD_REQUEST, List.of("Der Parameter „" + e.getParameterName() + "“ fehlt."));
    }

    private static ResponseEntity<ApiDtos.ErrorDto> body(HttpStatus s, List<String> errors) {
        return ResponseEntity.status(s).body(new ApiDtos.ErrorDto(s.value(), String.join(" ", errors), errors));
    }
}
