package de.roombook.api;

import de.roombook.service.ReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/reports")
@Tag(name = "Auswertungen", description = "Auslastung je Raum (Facility Management)")
public class ReportApi {
    private final ReportService reportService;

    public ReportApi(ReportService reportService) { this.reportService = reportService; }

    @GetMapping("/utilization")
    @Operation(summary = "Auslastung je Raum in Prozent (US-08)",
            description = "Bezugsgröße: buchbare Zeit Mo–Fr 08:00–20:00 im Zeitraum. Stornierte Buchungen zählen nicht.")
    public ReportService.UtilizationReport utilization(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return reportService.utilization(from, to);
    }

    @GetMapping(value = "/utilization.csv", produces = "text/csv")
    @Operation(summary = "Auslastung als CSV-Datei (Semikolon-getrennt, UTF-8)")
    public ResponseEntity<byte[]> csv(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        var report = reportService.utilization(from, to);
        byte[] body = ("﻿" + reportService.toCsv(report)).getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename("auslastung_" + from + "_" + to + ".csv").build().toString())
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(body);
    }
}
