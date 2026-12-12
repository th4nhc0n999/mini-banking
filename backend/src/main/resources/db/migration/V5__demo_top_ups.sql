CREATE TABLE demo_top_ups (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(id),
    amount BIGINT NOT NULL CHECK (amount > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE ledger_entries
    ALTER COLUMN transfer_id DROP NOT NULL,
    ADD COLUMN top_up_id UUID UNIQUE REFERENCES demo_top_ups(id),
    ADD CONSTRAINT chk_exactly_one_entry_source
        CHECK ((transfer_id IS NULL) <> (top_up_id IS NULL)),
    ADD CONSTRAINT chk_top_up_is_credit CHECK (top_up_id IS NULL OR direction = 'CREDIT');
