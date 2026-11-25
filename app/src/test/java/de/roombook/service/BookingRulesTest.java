package de.roombook.service;

import org.junit.jupiter.api.Test;

import java.time.*;

import static org.assertj.core.api.Assertions.*;

class BookingRulesTest {
    private static final ZoneId BERLIN = ZoneId.of("Europe/Berlin");
    private final BookingRules rules = new BookingRules();

    /** Montag, 30.11.2026, 09:07 Uhr Berlin */
    private final Instant now = ZonedDateTime.of(2026, 11, 30, 9, 7, 0, 0, BERLIN).toInstant();

    private LocalDate monday() { return LocalDate.of(2026, 11, 30); }

    @Test
    void validSlotIsAccepted() {
        var slot = rules.validateSlot(monday(), LocalTime.of(9, 15), LocalTime.of(10, 0), now);
        assertThat(Duration.between(slot.start(), slot.end())).isEqualTo(Duration.ofMinutes(45));
    }

    @Test
    void startMustBeAtLeastNextQuarterHour() {
        assertThatThrownBy(() -> rules.validateSlot(monday(), LocalTime.of(9, 0), LocalTime.of(10, 0), now))
                .isInstanceOf(BusinessException.class).hasMessageContaining("nächsten vollen Viertelstunde");
    }

    @Test
    void nextQuarterHourRoundsUp() {
        assertThat(rules.nextQuarterHour(now)).isEqualTo(ZonedDateTime.of(2026, 11, 30, 9, 15, 0, 0, BERLIN).toInstant());
        Instant exact = ZonedDateTime.of(2026, 11, 30, 9, 30, 0, 0, BERLIN).toInstant();
        assertThat(rules.nextQuarterHour(exact)).isEqualTo(exact);
    }

    @Test
    void weekendIsRejected() {
        assertThatThrownBy(() -> rules.validateSlot(LocalDate.of(2026, 12, 5), LocalTime.of(9, 0), LocalTime.of(10, 0), now))
                .hasMessageContaining("Montag bis Freitag");
    }

    @Test
    void openingHoursAndGridAreEnforced() {
        assertThatThrownBy(() -> rules.validateSlot(monday().plusDays(1), LocalTime.of(7, 45), LocalTime.of(9, 0), now))
                .hasMessageContaining("08:00 bis 20:00");
        assertThatThrownBy(() -> rules.validateSlot(monday().plusDays(1), LocalTime.of(19, 0), LocalTime.of(20, 15), now))
                .hasMessageContaining("08:00 bis 20:00");
        assertThatThrownBy(() -> rules.validateSlot(monday().plusDays(1), LocalTime.of(9, 10), LocalTime.of(10, 0), now))
                .hasMessageContaining("15-Minuten-Raster");
        assertThatCode(() -> rules.validateSlot(monday().plusDays(1), LocalTime.of(16, 0), LocalTime.of(20, 0), now))
                .doesNotThrowAnyException();
    }

    @Test
    void durationLimits() {
        assertThatThrownBy(() -> rules.validateSlot(monday().plusDays(1), LocalTime.of(9, 0), LocalTime.of(13, 15), now))
                .hasMessageContaining("höchstens 4 Stunden");
        assertThatThrownBy(() -> rules.validateSlot(monday().plusDays(1), LocalTime.of(9, 0), LocalTime.of(9, 0), now))
                .hasMessageContaining("nach dem Beginn");
        assertThatCode(() -> rules.validateSlot(monday().plusDays(1), LocalTime.of(9, 0), LocalTime.of(9, 15), now))
                .doesNotThrowAnyException();
    }

    @Test
    void atMost60DaysInAdvance() {
        LocalDate day60 = LocalDate.of(2027, 1, 29); // Freitag, 60 Tage nach dem 30.11.2026
        assertThatCode(() -> rules.validateSlot(day60, LocalTime.of(9, 0), LocalTime.of(10, 0), now)).doesNotThrowAnyException();
        assertThatThrownBy(() -> rules.validateSlot(LocalDate.of(2027, 2, 1), LocalTime.of(9, 0), LocalTime.of(10, 0), now))
                .hasMessageContaining("60 Tage");
    }

    @Test
    void daylightSavingTimeIsHandled() {
        Instant beforeDst = ZonedDateTime.of(2027, 3, 1, 8, 0, 0, 0, BERLIN).toInstant();
        // Montag nach der Umstellung auf Sommerzeit (28.03.2027): 09:00 Berlin = 07:00 UTC
        var summer = rules.validateSlot(LocalDate.of(2027, 3, 29), LocalTime.of(9, 0), LocalTime.of(10, 0), beforeDst);
        assertThat(summer.start()).isEqualTo(Instant.parse("2027-03-29T07:00:00Z"));
        // Freitag davor (Winterzeit): 09:00 Berlin = 08:00 UTC
        var winter = rules.validateSlot(LocalDate.of(2027, 3, 26), LocalTime.of(9, 0), LocalTime.of(10, 0), beforeDst);
        assertThat(winter.start()).isEqualTo(Instant.parse("2027-03-26T08:00:00Z"));
    }

    @Test
    void titleAndParticipants() {
        assertThatThrownBy(() -> rules.validateTitleAndParticipants("ab", 2, 4)).hasMessageContaining("3 und 100");
        assertThatThrownBy(() -> rules.validateTitleAndParticipants("Meeting", 5, 4)).hasMessageContaining("Kapazität");
        assertThatThrownBy(() -> rules.validateTitleAndParticipants("Meeting", null, 4)).hasMessageContaining("Teilnehmerzahl");
        assertThatCode(() -> rules.validateTitleAndParticipants("Meeting", 4, 4)).doesNotThrowAnyException();
    }

    @Test
    void changeDeadlineOneHourBeforeStart() {
        Instant start = ZonedDateTime.of(2026, 11, 30, 11, 0, 0, 0, BERLIN).toInstant();
        assertThat(rules.isChangeable(start, start.minus(Duration.ofMinutes(60)))).isTrue();
        assertThat(rules.isChangeable(start, start.minus(Duration.ofMinutes(59)))).isFalse();
    }
}
