package de.roombook.service;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

class ReportServiceTest {
    @Test
    void bookableDaysCountsWeekdaysOnly() {
        // 01.12.2026 (Di) bis 31.12.2026 (Do): 23 Werktage
        assertThat(ReportService.bookableDays(LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31))).isEqualTo(23);
        assertThat(ReportService.bookableDays(LocalDate.of(2026, 12, 5), LocalDate.of(2026, 12, 6))).isZero();
    }

    @Test
    void generatedPasswordsFulfilPolicy() {
        for (int i = 0; i < 50; i++) {
            assertThat(UserService.passwordPolicyErrors(UserService.generatePassword())).isEmpty();
        }
    }
}
