CREATE TABLE company (
    id          int PRIMARY KEY CHECK (id = 1),
    name        text NOT NULL,
    -- The month the business year starts in. The quarters are counted from it.
    year_starts int NOT NULL CHECK (year_starts BETWEEN 1 AND 12),
    made_at     timestamptz NOT NULL
);

CREATE TABLE people (
    id            uuid PRIMARY KEY,
    name          text NOT NULL,
    email         text NOT NULL UNIQUE,
    password_hash text NOT NULL,
    role          text NOT NULL CHECK (role IN ('manager', 'rep')),
    title         text NOT NULL,
    -- Commission in hundredths of a percent: up to the quota, and for what is above it.
    rate_bp       int NOT NULL CHECK (rate_bp BETWEEN 0 AND 5000),
    extra_bp      int NOT NULL CHECK (extra_bp BETWEEN 0 AND 5000),
    quota_cents   bigint NOT NULL CHECK (quota_cents >= 0),
    joined_on     date NOT NULL
);

-- What was agreed for one quarter. Without a row the usual quota of the person counts.
CREATE TABLE quotas (
    person_id uuid NOT NULL REFERENCES people ON DELETE CASCADE,
    starts_on date NOT NULL,
    cents     bigint NOT NULL CHECK (cents >= 0),
    PRIMARY KEY (person_id, starts_on)
);

CREATE TABLE sessions (
    token_hash text PRIMARY KEY,
    person_id  uuid NOT NULL REFERENCES people ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);

-- Wrong passwords. In the database, because more than one copy of the server runs.
CREATE TABLE tries (
    id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL,
    at    timestamptz NOT NULL
);
CREATE INDEX ON tries (email, at);

CREATE SEQUENCE deal_numbers START 1001;

CREATE TABLE deals (
    id           uuid PRIMARY KEY,
    number       int NOT NULL UNIQUE,
    name         text NOT NULL,
    contact      text NOT NULL,
    contact_role text NOT NULL,
    email        text NOT NULL,
    city         text NOT NULL,
    segment      text NOT NULL CHECK (segment IN ('offices', 'schools', 'restaurants', 'studios', 'hotels')),
    source       text NOT NULL CHECK (source IN ('website', 'architect', 'fair', 'referral', 'cold')),
    owner_id     uuid NOT NULL REFERENCES people,
    stage        text NOT NULL CHECK (stage IN ('talk', 'survey', 'proposal', 'terms', 'won', 'lost')),
    -- Always the sum of the lines less the discount.
    cents        bigint NOT NULL CHECK (cents >= 0),
    discount_bp  int NOT NULL DEFAULT 0 CHECK (discount_bp BETWEEN 0 AND 3000),
    closes_on    date NOT NULL,
    closed_at    timestamptz,
    lost_why     text,
    next_step    text NOT NULL DEFAULT '',
    next_on      date,
    made_at      timestamptz NOT NULL,
    touched_at   timestamptz NOT NULL,
    CHECK ((stage IN ('won', 'lost')) = (closed_at IS NOT NULL)),
    CHECK ((stage = 'lost') = (lost_why IS NOT NULL))
);
CREATE INDEX ON deals (closed_at);
CREATE INDEX ON deals (owner_id, stage);

CREATE TABLE deal_lines (
    id         uuid PRIMARY KEY,
    deal_id    uuid NOT NULL REFERENCES deals ON DELETE CASCADE,
    place      int NOT NULL,
    name       text NOT NULL,
    qty        int NOT NULL CHECK (qty > 0),
    unit_cents bigint NOT NULL CHECK (unit_cents >= 0),
    UNIQUE (deal_id, place)
);

CREATE TABLE leads (
    id           uuid PRIMARY KEY,
    company      text NOT NULL,
    contact      text NOT NULL,
    contact_role text NOT NULL,
    email        text NOT NULL,
    phone        text NOT NULL,
    city         text NOT NULL,
    segment      text NOT NULL CHECK (segment IN ('offices', 'schools', 'restaurants', 'studios', 'hotels')),
    source       text NOT NULL CHECK (source IN ('website', 'architect', 'fair', 'referral', 'cold')),
    status       text NOT NULL CHECK (status IN ('new', 'tried', 'talking', 'deal', 'dropped')),
    need         text NOT NULL,
    rooms        int NOT NULL CHECK (rooms > 0),
    guess_cents  bigint NOT NULL CHECK (guess_cents >= 0),
    owner_id     uuid REFERENCES people,
    deal_id      uuid REFERENCES deals ON DELETE SET NULL,
    made_at      timestamptz NOT NULL,
    touched_at   timestamptz
);
CREATE INDEX ON leads (status);

-- What people did: calls, meetings, notes, and every move of a deal.
CREATE TABLE doings (
    id        uuid PRIMARY KEY,
    at        timestamptz NOT NULL,
    person_id uuid NOT NULL REFERENCES people ON DELETE CASCADE,
    deal_id   uuid REFERENCES deals ON DELETE CASCADE,
    lead_id   uuid REFERENCES leads ON DELETE CASCADE,
    kind      text NOT NULL CHECK (kind IN ('call', 'meeting', 'email', 'note', 'move', 'won', 'lost')),
    text      text NOT NULL,
    CHECK (deal_id IS NOT NULL OR lead_id IS NOT NULL)
);
CREATE INDEX ON doings (deal_id, at);
CREATE INDEX ON doings (lead_id, at);
CREATE INDEX ON doings (person_id, at);

CREATE TABLE watches (
    person_id uuid NOT NULL REFERENCES people ON DELETE CASCADE,
    deal_id   uuid NOT NULL REFERENCES deals ON DELETE CASCADE,
    PRIMARY KEY (person_id, deal_id)
);

CREATE TABLE notices (
    id        uuid PRIMARY KEY,
    person_id uuid NOT NULL REFERENCES people ON DELETE CASCADE,
    at        timestamptz NOT NULL,
    title     text NOT NULL,
    text      text NOT NULL,
    link      text NOT NULL,
    read_at   timestamptz
);
CREATE INDEX ON notices (person_id, at DESC);
