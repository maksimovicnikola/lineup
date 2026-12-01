-- Score of a played match. A captain enters it and the other team confirms or disputes it; the
-- manager's score is final. The five columns are set together or not at all.
alter table public.matches
  add column home_score smallint check (home_score between 0 and 99),
  add column away_score smallint check (away_score between 0 and 99),
  add column result_status text check (result_status in ('reported', 'confirmed', 'disputed')),
  add column result_by text check (result_by in ('home', 'away', 'manager')),
  add column result_at timestamptz,
  add constraint matches_result_complete check (
    num_nulls(home_score, away_score, result_status, result_by, result_at) in (0, 5)
  );
