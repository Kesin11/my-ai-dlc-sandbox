# Scalability Requirements — Unit: cli-analyzer

> Source: `nfr-requirements-questions.md` Q4 (= A). Consumes
> `inception/application-design/services.md` ("Scaling: Not applicable"
> finding), `inception/requirements-analysis/requirements.md` (NFR1).

## Position: Not applicable

Per Q4 and consistent with `services.md`'s own "Lifecycle and scaling
characteristics" section: this is a single, short-lived local CLI
process — one user, one command at a time, one local DuckDB file. There
is no horizontal-scaling, vertical-scaling, or growth-driven scaling
dimension to this tool at this scope (no long-running server, no
background workers, per C2's manual-invocation constraint).

Note on concurrent-invocation handling specifically: `services.md` does
not declare this permanently out of scope — it explicitly points the
question forward to "a later NFR Requirements/NFR Design pass" (i.e.
this exact stage). Q4's human answer (A) is this stage's actual decision
to close that forwarded question as not applicable, on the grounds that
no FR/NFR/story asks for concurrent invocations and the tool's single-
user, on-demand usage model (C2) gives no reason to design for it. This
is a decision made here, not an inherited conclusion from `services.md`.

## No data-growth requirement set

`requirements.md`'s NFR1 already caps the target scale (hundreds to a few
thousand runs); Q4 = A declines to add a further growth-responsiveness
requirement beyond that fixed ceiling. If usage ever grows past that
ceiling, it is a future requirements-analysis concern, not something this
stage should speculate about now.
