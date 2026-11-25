package de.roombook.web;

import de.roombook.service.BusinessException;
import de.roombook.service.ReportService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;

/** US-08: Auslastungsauswertung für das Facility Management. */
@Controller
public class ReportController {
    private final ReportService reportService;
    private final Clock clock;

    public ReportController(ReportService reportService, Clock clock) {
        this.reportService = reportService;
        this.clock = clock;
    }

    @GetMapping("/reports/utilization")
    public String utilization(@RequestParam(required = false) String from, @RequestParam(required = false) String to,
                              Model model) {
        LocalDate today = LocalDate.now(clock);
        LocalDate f = today.withDayOfMonth(1);
        LocalDate t = f.plusMonths(1).minusDays(1);
        try {
            if (from != null && !from.isBlank()) f = FormParsing.date(from, "einen Beginn");
            if (to != null && !to.isBlank()) t = FormParsing.date(to, "ein Ende");
            model.addAttribute("report", reportService.utilization(f, t));
        } catch (BusinessException e) {
            model.addAttribute("errors", e.getMessages());
        }
        model.addAttribute("from", f);
        model.addAttribute("to", t);
        return "reports/utilization";
    }

    @GetMapping("/reports/utilization.csv")
    public ResponseEntity<byte[]> csv(@RequestParam String from, @RequestParam String to) {
        var report = reportService.utilization(FormParsing.date(from, "einen Beginn"), FormParsing.date(to, "ein Ende"));
        // BOM, damit Excel die Datei als UTF-8 erkennt
        byte[] body = ("﻿" + reportService.toCsv(report)).getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename("auslastung_" + report.from() + "_" + report.to() + ".csv").build().toString())
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(body);
    }
}
