# Repository structure

Every file in this repo and what is inside it. The tree below is **generated** —
run `python .ai/skills/repo_tree/gen_tree.py --project . --output docs/STRUCTURE.md`
to refresh it, and never edit between the markers by hand.

<!-- BEGIN GENERATED TREE (depth=all entries=all) -->
```text
StepByLearn/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug.yml
│   │   └── feature.yml
│   ├── workflows/
│   │   ├── android.yml
│   │   ├── ci.yml
│   │   ├── docs.yml
│   │   └── security.yml
│   ├── copilot-instructions.md                   # Copilot's copy of AGENTS.md (generated)
│   └── dependabot.yml
├── android/                                      # Android app: the Capacitor native project (template plus a few deliberate…
│   ├── app/
│   │   ├── src/
│   │   │   └── main/
│   │   │       ├── java/
│   │   │       │   └── io/
│   │   │       │       └── github/
│   │   │       │           └── joka7/
│   │   │       │               └── stepbylearn/
│   │   │       │                   └── MainActivity.java  # Hands Google's Drive-consent result back to the sign-in plugin
│   │   │       ├── res/
│   │   │       │   ├── drawable/
│   │   │       │   │   ├── ic_launcher_background.xml
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-land-hdpi/
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-land-mdpi/
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-land-xhdpi/
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-land-xxhdpi/
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-land-xxxhdpi/
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-port-hdpi/
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-port-mdpi/
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-port-xhdpi/
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-port-xxhdpi/
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-port-xxxhdpi/
│   │   │       │   │   └── splash.png
│   │   │       │   ├── drawable-v24/
│   │   │       │   │   └── ic_launcher_foreground.xml
│   │   │       │   ├── layout/
│   │   │       │   │   └── activity_main.xml
│   │   │       │   ├── mipmap-anydpi-v26/
│   │   │       │   │   ├── ic_launcher.xml
│   │   │       │   │   └── ic_launcher_round.xml
│   │   │       │   ├── mipmap-hdpi/
│   │   │       │   │   ├── ic_launcher.png
│   │   │       │   │   ├── ic_launcher_foreground.png
│   │   │       │   │   └── ic_launcher_round.png
│   │   │       │   ├── mipmap-mdpi/
│   │   │       │   │   ├── ic_launcher.png
│   │   │       │   │   ├── ic_launcher_foreground.png
│   │   │       │   │   └── ic_launcher_round.png
│   │   │       │   ├── mipmap-xhdpi/
│   │   │       │   │   ├── ic_launcher.png
│   │   │       │   │   ├── ic_launcher_foreground.png
│   │   │       │   │   └── ic_launcher_round.png
│   │   │       │   ├── mipmap-xxhdpi/
│   │   │       │   │   ├── ic_launcher.png
│   │   │       │   │   ├── ic_launcher_foreground.png
│   │   │       │   │   └── ic_launcher_round.png
│   │   │       │   ├── mipmap-xxxhdpi/
│   │   │       │   │   ├── ic_launcher.png
│   │   │       │   │   ├── ic_launcher_foreground.png
│   │   │       │   │   └── ic_launcher_round.png
│   │   │       │   ├── values/
│   │   │       │   │   ├── ic_launcher_background.xml
│   │   │       │   │   ├── strings.xml
│   │   │       │   │   └── styles.xml
│   │   │       │   └── xml/
│   │   │       │       └── file_paths.xml
│   │   │       └── AndroidManifest.xml
│   │   ├── .gitignore
│   │   ├── build.gradle
│   │   ├── capacitor.build.gradle
│   │   └── proguard-rules.pro
│   ├── gradle/
│   │   └── wrapper/
│   │       ├── gradle-wrapper.jar
│   │       └── gradle-wrapper.properties
│   ├── .gitignore
│   ├── build.gradle
│   ├── capacitor.settings.gradle
│   ├── gradle.properties
│   ├── gradlew
│   ├── gradlew.bat
│   ├── settings.gradle
│   └── variables.gradle
├── docs/
│   ├── screenshots/
│   │   ├── analytics.png
│   │   ├── calendar.png
│   │   ├── dashboard.png
│   │   ├── manual-builder.png
│   │   ├── settings.png
│   │   └── study-desk.png
│   ├── .structure-notes.toml
│   ├── HLD.md                                    # StepByLearn — High-Level Design
│   ├── LLD.md                                    # StepByLearn — Low-Level Design
│   └── STRUCTURE.md                              # Repository structure
├── e2e/
│   ├── csp.spec.ts
│   ├── privacy.spec.ts
│   ├── screenshots.spec.ts
│   └── smoke.spec.ts
├── legacy-python/                                # Earlier FastAPI + SQLite implementation, kept for reference only — not part…
│   ├── src/                                      # The old backend's source
│   │   └── stepbylearn/
│   │       ├── ai/
│   │       │   ├── __init__.py                   # AI layer: the Strategy Pattern for hybrid local/cloud generation.
│   │       │   ├── base.py                       # The AI strategy interface (Strategy Pattern).
│   │       │   ├── cloud_anthropic.py            # Cloud AI backend using the Anthropic Claude API (high-fidelity generation).
│   │       │   ├── json_healer.py                # Coerce fragile LLM output into validated Pydantic domain models.
│   │       │   ├── local_ollama.py               # Local, free AI backend driven by an Ollama daemon (Llama3 / Mistral).
│   │       │   ├── prompts.py                    # Versioned prompt templates for syllabus generation.
│   │       │   └── resolver.py                   # Runtime AI strategy resolution (the Strategy Pattern's selection logic).
│   │       ├── api/
│   │       │   ├── routes/
│   │       │   │   ├── __init__.py               # HTTP route modules for the StepByLearn API.
│   │       │   │   ├── calendar.py               # Calendar scheduling and retrieval routes.
│   │       │   │   ├── health.py                 # Health and engine-availability probes.
│   │       │   │   ├── paths.py                  # Learning-path generation and retrieval routes.
│   │       │   │   ├── settings.py               # Settings and provider-preference routes (including safe key storage).
│   │       │   │   └── steps.py                  # Step progression routes (fully offline).
│   │       │   ├── __init__.py                   # FastAPI delivery layer: thin controllers over the application services.
│   │       │   ├── app.py                        # FastAPI application factory, lifespan, and error translation.
│   │       │   ├── container.py                  # Composition root: builds and holds long-lived application dependencies.
│   │       │   ├── deps.py                       # FastAPI dependency helpers exposing the container to routes.
│   │       │   └── schemas.py                    # API request/response DTOs (the HTTP boundary contract).
│   │       ├── config/
│   │       │   ├── __init__.py                   # Application configuration: runtime settings and filesystem path resolution.
│   │       │   ├── paths.py                      # Resolve OS-appropriate filesystem locations for local-first storage.
│   │       │   └── settings.py                   # Runtime settings loaded from the environment (via `pydantic-settings`).
│   │       ├── db/
│   │       │   ├── migrations/
│   │       │   │   ├── versions/
│   │       │   │   │   ├── .gitkeep
│   │       │   │   │   └── 09d0a37b13a1_baseline_schema.py  # Baseline schema
│   │       │   │   ├── env.py                    # Alembic migration environment.
│   │       │   │   └── script.py.mako
│   │       │   ├── __init__.py                   # SQLite persistence detail.
│   │       │   ├── engine.py                     # SQLite engine and session factory construction.
│   │       │   ├── mappers.py                    # Translation between ORM rows and Pydantic domain models.
│   │       │   └── orm.py                        # SQLAlchemy 2.0 ORM table definitions (the physical schema).
│   │       ├── domain/
│   │       │   ├── __init__.py                   # Pure domain layer: models, enums, and exceptions with no I/O dependencies.
│   │       │   ├── enums.py                      # Enumerations shared across the domain.
│   │       │   ├── exceptions.py                 # Domain-specific exception hierarchy.
│   │       │   ├── ids.py                        # Time-sortable identifier generation.
│   │       │   └── models.py                     # Domain models (Pydantic v2).
│   │       ├── repositories/
│   │       │   ├── __init__.py                   # Repository layer: offline-capable data access behind stable interfaces.
│   │       │   ├── base.py                       # Abstract repository protocols.
│   │       │   ├── calendar_repo.py              # SQLAlchemy implementation of the calendar repository.
│   │       │   ├── learning_path_repo.py         # SQLAlchemy implementation of the learning-path repository.
│   │       │   ├── settings_repo.py              # SQLAlchemy implementation of the singleton settings repository.
│   │       │   ├── step_repo.py                  # SQLAlchemy implementation of the step repository.
│   │       │   └── unit_of_work.py               # Unit of Work: a single transactional boundary over all repositories.
│   │       ├── security/
│   │       │   ├── __init__.py                   # Secret handling: keyring-first cloud API key storage with encrypted fallback.
│   │       │   └── secret_store.py               # Cloud API key storage with a keyring-first, encrypted-DB-fallback strategy.
│   │       ├── services/
│   │       │   ├── __init__.py                   # Application services: use-case orchestration over repositories and AI.
│   │       │   ├── calendar_service.py           # Calendar scheduling: map ordered path steps onto concrete dates.
│   │       │   ├── path_generation.py            # Path generation use-case: resolve strategy -> generate -> heal -> persist.
│   │       │   └── progress_service.py           # Offline progression tracking: mark steps done and compute completion stats.
│   │       ├── web/
│   │       │   ├── assets/
│   │       │   │   ├── app.css
│   │       │   │   └── app.js
│   │       │   ├── index.html
│   │       │   └── sw.js
│   │       ├── __init__.py                       # Offline-first, hybrid-AI, step-by-step learning platform.
│   │       └── __main__.py                       # Console entrypoint: launch the local FastAPI server.
│   ├── tests/                                    # The old backend's tests
│   │   ├── e2e/
│   │   │   └── test_api_offline.py               # End-to-end API test proving the full flow works entirely offline.
│   │   ├── integration/
│   │   │   ├── test_path_generation.py           # Integration tests for the path-generation orchestration.
│   │   │   └── test_repositories.py              # Integration tests for the repositories against a real SQLite database.
│   │   ├── unit/
│   │   │   ├── test_calendar_service.py          # Tests for calendar scheduling logic.
│   │   │   ├── test_json_healer.py               # Tests for the fragile-JSON healing pipeline (the highest-risk component).
│   │   │   └── test_strategy_resolver.py         # Tests for runtime AI strategy resolution.
│   │   ├── __init__.py
│   │   └── conftest.py                           # Shared pytest fixtures: in-memory database, fakes, and a wired container.
│   ├── .env.example
│   ├── .python-version
│   ├── Makefile
│   ├── alembic.ini
│   ├── pyproject.toml
│   └── uv.lock
├── public/                                       # Static assets + PWA manifest
│   ├── icons/
│   │   ├── icon-128.png
│   │   ├── icon-16.png
│   │   ├── icon-180.png
│   │   ├── icon-192.png
│   │   ├── icon-256.png
│   │   ├── icon-32.png
│   │   ├── icon-384.png
│   │   ├── icon-48.png
│   │   ├── icon-512.png
│   │   ├── icon-64.png
│   │   └── icon-96.png
│   ├── apple-touch-icon.png
│   ├── icon.svg
│   ├── manifest.webmanifest
│   ├── privacy.fr.html
│   ├── privacy.he.html
│   └── privacy.html
├── src/
│   ├── ai/
│   │   ├── jsonHealer.test.ts
│   │   ├── jsonHealer.ts
│   │   ├── prompts.test.ts
│   │   ├── prompts.ts
│   │   ├── resolver.test.ts
│   │   ├── resolver.ts
│   │   └── strategy.ts
│   ├── components/                               # React UI — App shell, screens, layout chrome
│   │   ├── layout/                               # Sidebar + top bar chrome
│   │   │   ├── Sidebar.tsx                       # Left nav: view switcher
│   │   │   └── TopBar.tsx                        # Path selector + delete
│   │   ├── screens/                              # The five views: Dashboard, Study, Calendar, Analytics, ManualBuilder
│   │   │   ├── study/                            # Sub-components used only within StudyView
│   │   │   │   ├── AddStepModal.tsx              # Add a step manually
│   │   │   │   ├── EditStepModal.tsx             # Edit an existing step
│   │   │   │   ├── OneByOneSteps.tsx
│   │   │   │   └── StudyMaterialTab.tsx          # A step's learning resources
│   │   │   ├── AnalyticsView.tsx                 # Progress/streak stats, by content type
│   │   │   ├── CalendarView.tsx                  # Scheduling a path's steps onto dates
│   │   │   ├── DashboardView.tsx                 # Path list + new-path generation form
│   │   │   ├── ManualBuilderView.tsx             # Build a path without AI
│   │   │   ├── OneByOneCourse.tsx
│   │   │   └── StudyView.tsx                     # Active step study desk
│   │   ├── ui/
│   │   │   ├── ConfirmDialog.tsx
│   │   │   ├── ErrorBoundary.tsx
│   │   │   ├── ExternalAiPanel.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── OneStepBuilder.tsx
│   │   │   ├── StepDraftCard.tsx
│   │   │   ├── StepReviewList.tsx
│   │   │   ├── ToastProvider.tsx
│   │   │   └── toast.ts
│   │   ├── GithubIcon.tsx
│   │   ├── SettingsModal.tsx                     # Provider + API key + model settings
│   │   └── viewTypes.ts
│   ├── db/
│   │   └── database.ts
│   ├── domain/
│   │   ├── dates.test.ts
│   │   ├── dates.ts
│   │   ├── durations.test.ts
│   │   ├── durations.ts
│   │   ├── ids.test.ts
│   │   ├── ids.ts
│   │   ├── stamp.test.ts
│   │   ├── stamp.ts
│   │   ├── storedPath.test.ts
│   │   ├── storedPath.ts
│   │   ├── types.ts
│   │   ├── urls.test.ts
│   │   └── urls.ts
│   ├── hooks/
│   │   ├── useAuthUser.ts
│   │   ├── useBackClose.ts
│   │   └── useCloudSync.ts
│   ├── i18n/
│   │   ├── I18nProvider.tsx
│   │   ├── context.ts
│   │   ├── en.ts
│   │   ├── errors.test.ts
│   │   ├── errors.ts
│   │   ├── fr.ts
│   │   ├── he.ts
│   │   ├── locale.test.ts
│   │   ├── locale.ts
│   │   ├── strings.test.ts
│   │   └── strings.ts
│   ├── repositories/
│   │   ├── aiModeRepository.test.ts
│   │   ├── aiModeRepository.ts
│   │   ├── pathRepository.test.ts
│   │   ├── pathRepository.ts
│   │   ├── settingsRepository.test.ts
│   │   ├── settingsRepository.ts
│   │   ├── stepDeliveryRepository.test.ts
│   │   └── stepDeliveryRepository.ts
│   ├── services/
│   │   ├── calendar.test.ts
│   │   ├── calendar.ts
│   │   ├── download.ts
│   │   ├── generation.test.ts
│   │   ├── generation.ts
│   │   ├── manualBuilder.test.ts
│   │   ├── manualBuilder.ts
│   │   ├── pathExport.test.ts
│   │   ├── pathExport.ts
│   │   ├── progress.test.ts
│   │   └── progress.ts
│   ├── sync/
│   │   ├── clientId.test.ts
│   │   ├── clientId.ts
│   │   ├── dataOwner.test.ts
│   │   ├── dataOwner.ts
│   │   ├── drive.ts
│   │   ├── driveDocument.test.ts
│   │   ├── driveDocument.ts
│   │   ├── driveSync.test.ts
│   │   ├── driveSync.ts
│   │   ├── nativeGoogleAuth.test.ts
│   │   ├── nativeGoogleAuth.ts
│   │   ├── pathDriveSync.test.ts
│   │   ├── pathDriveSync.ts
│   │   ├── pathStore.test.ts
│   │   ├── pathStore.ts
│   │   ├── syncPlan.test.ts
│   │   └── syncPlan.ts
│   ├── App.tsx
│   ├── csp.test.ts
│   ├── csp.ts
│   ├── index.css
│   ├── main.tsx
│   └── vite-env.d.ts
├── .ai                                           # Ogen-ai submodule — the shared source of rules, skills and the ai-sync…
├── .env.local.example
├── .gitignore
├── .gitmodules
├── .prettierignore
├── .prettierrc
├── AGENTS.md                                     # The compiled coding rules every AI assistant reads — generated, do not…
├── CLAUDE.md                                     # Claude Code's copy of AGENTS.md (generated)
├── GEMINI.md                                     # Gemini CLI's copy of AGENTS.md (generated)
├── LICENSE
├── README.md                                     # StepByLearn
├── SECURITY.md                                   # Security Policy
├── ai-config.toml                                # Which rule fragments and target tools ai-sync compiles for this repo
├── capacitor.config.json                         # Capacitor app id, name and the web build folder to wrap
├── eslint.config.js
├── firestore.rules
├── index.html
├── package-lock.json
├── package.json
├── playwright.config.ts
├── tsconfig.json
├── vercel.json
├── vite.config.ts
└── vitest.config.ts
```
<!-- END GENERATED TREE -->
