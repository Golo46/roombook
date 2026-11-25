-- RoomBook Grundschema
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE locations (
    id    BIGSERIAL PRIMARY KEY,
    name  VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE users (
    id                    BIGSERIAL PRIMARY KEY,
    email                 VARCHAR(254) NOT NULL,
    display_name          VARCHAR(100) NOT NULL,
    password_hash         VARCHAR(100) NOT NULL,
    role                  VARCHAR(20)  NOT NULL CHECK (role IN ('EMPLOYEE', 'FACILITY', 'ADMIN')),
    active                BOOLEAN      NOT NULL DEFAULT TRUE,
    must_change_password  BOOLEAN      NOT NULL DEFAULT TRUE,
    failed_attempts       INT          NOT NULL DEFAULT 0,
    locked_until          TIMESTAMPTZ,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_users_email ON users (lower(email));

CREATE TABLE rooms (
    id           BIGSERIAL PRIMARY KEY,
    name         VARCHAR(100) NOT NULL,
    location_id  BIGINT       NOT NULL REFERENCES locations (id),
    capacity     INT          NOT NULL CHECK (capacity BETWEEN 1 AND 200),
    accessible   BOOLEAN      NOT NULL DEFAULT FALSE,
    active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_rooms_location_name ON rooms (location_id, lower(name));

CREATE TABLE room_equipment (
    room_id    BIGINT      NOT NULL REFERENCES rooms (id),
    equipment  VARCHAR(30) NOT NULL CHECK (equipment IN ('BEAMER', 'VIDEO_CONFERENCE', 'WHITEBOARD')),
    PRIMARY KEY (room_id, equipment)
);

CREATE TABLE bookings (
    id                     BIGSERIAL PRIMARY KEY,
    room_id                BIGINT       NOT NULL REFERENCES rooms (id),
    user_id                BIGINT       REFERENCES users (id),
    title                  VARCHAR(100),
    participants           INT          NOT NULL CHECK (participants >= 1),
    start_time             TIMESTAMPTZ  NOT NULL,
    end_time               TIMESTAMPTZ  NOT NULL,
    status                 VARCHAR(20)  NOT NULL CHECK (status IN ('ACTIVE', 'CANCELLED')),
    cancel_reason          VARCHAR(30)  CHECK (cancel_reason IN ('BY_USER', 'ROOM_DEACTIVATED', 'USER_LOCKED')),
    cancelled_at           TIMESTAMPTZ,
    cancellation_notified  BOOLEAN      NOT NULL DEFAULT TRUE,
    anonymized             BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version                BIGINT       NOT NULL DEFAULT 0,
    CHECK (end_time > start_time),
    -- Garantiert auf Datenbankebene, dass sich aktive Buchungen eines Raums nie
    -- überschneiden - auch bei gleichzeitigen Transaktionen.
    CONSTRAINT ex_bookings_no_overlap EXCLUDE USING gist (
        room_id WITH =,
        tstzrange(start_time, end_time, '[)') WITH &&
    ) WHERE (status = 'ACTIVE')
);
CREATE INDEX ix_bookings_user_start ON bookings (user_id, start_time);
CREATE INDEX ix_bookings_room_start ON bookings (room_id, start_time);
CREATE INDEX ix_bookings_end_time ON bookings (end_time) WHERE anonymized = FALSE;
CREATE INDEX ix_bookings_unnotified ON bookings (user_id) WHERE cancellation_notified = FALSE;
