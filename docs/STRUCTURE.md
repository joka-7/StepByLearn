# Repository structure

Every file in this repo and what is inside it. The tree below is **generated** —
run `python .ai/skills/repo-tree/gen_tree.py --project . --output docs/STRUCTURE.md`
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
│   ├── accessibility.spec.ts
│   ├── ai.spec.ts
│   ├── backup.spec.ts
│   ├── calendar.spec.ts
│   ├── csp.spec.ts
│   ├── notes.spec.ts
│   ├── privacy.spec.ts
│   ├── screenshots.spec.ts
│   ├── signout.spec.ts
│   ├── smoke.spec.ts
│   ├── study.spec.ts
│   ├── support.ts
│   ├── today.spec.ts
│   └── trash.spec.ts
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
│   │   ├── geminiModels.test.ts
│   │   ├── geminiModels.ts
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
│   │   │   │   ├── RenameCourseModal.tsx         # Rename the open course
│   │   │   │   ├── StepExplanationPanel.tsx
│   │   │   │   ├── StepNotes.tsx                 # The learner's notes on a step, saved while typing
│   │   │   │   └── StudyMaterialTab.tsx          # A step's learning resources
│   │   │   ├── AnalyticsView.tsx                 # Progress/streak stats, by content type
│   │   │   ├── CalendarView.tsx                  # Scheduling a path's steps onto dates
│   │   │   ├── DashboardView.tsx                 # Path list + new-path generation form
│   │   │   ├── ManualBuilderView.tsx             # Build a path without AI
│   │   │   ├── OneByOneCourse.tsx
│   │   │   ├── ScheduleDialog.tsx                # Start date, pace and days off for dating a course's steps
│   │   │   ├── StudyView.tsx                     # Active step study desk
│   │   │   └── TodayCard.tsx                     # The step to continue with today, and what else is due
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
│   │   ├── BackupSection.tsx                     # Save all courses to a file, and restore them
│   │   ├── GithubIcon.tsx
│   │   ├── SettingsModal.tsx                     # Provider + API key + model settings
│   │   ├── TrashSection.tsx                      # Deleted courses that can still be restored
│   │   └── viewTypes.ts
│   ├── db/
│   │   └── database.ts
│   ├── domain/
│   │   ├── courseLink.test.ts
│   │   ├── courseLink.ts
│   │   ├── dates.test.ts
│   │   ├── dates.ts
│   │   ├── durations.test.ts
│   │   ├── durations.ts
│   │   ├── explanation.test.ts
│   │   ├── explanation.ts
│   │   ├── ids.test.ts
│   │   ├── ids.ts
│   │   ├── pathEdits.test.ts
│   │   ├── pathEdits.ts
│   │   ├── pathMerge.test.ts
│   │   ├── pathMerge.ts
│   │   ├── stamp.test.ts
│   │   ├── stamp.ts
│   │   ├── storedPath.test.ts
│   │   ├── storedPath.ts
│   │   ├── types.ts
│   │   ├── urls.test.ts
│   │   └── urls.ts
│   ├── fonts/                                    # Inter and JetBrains Mono, served with the app: files, @font-face rules,…
│   │   ├── LICENSE-inter.txt
│   │   ├── LICENSE-jetbrains-mono.txt
│   │   ├── fonts.css
│   │   ├── inter-cyrillic-ext-wght-normal.woff2
│   │   ├── inter-cyrillic-wght-normal.woff2
│   │   ├── inter-greek-ext-wght-normal.woff2
│   │   ├── inter-greek-wght-normal.woff2
│   │   ├── inter-latin-ext-wght-normal.woff2
│   │   ├── inter-latin-wght-normal.woff2
│   │   ├── inter-vietnamese-wght-normal.woff2
│   │   ├── jetbrains-mono-cyrillic-ext-wght-normal.woff2
│   │   ├── jetbrains-mono-cyrillic-wght-normal.woff2
│   │   ├── jetbrains-mono-greek-wght-normal.woff2
│   │   ├── jetbrains-mono-latin-ext-wght-normal.woff2
│   │   ├── jetbrains-mono-latin-wght-normal.woff2
│   │   └── jetbrains-mono-vietnamese-wght-normal.woff2
│   ├── hooks/
│   │   ├── useAuthUser.ts
│   │   ├── useAutosave.ts
│   │   ├── useBackClose.ts
│   │   ├── useCloudSync.ts
│   │   ├── useCourseLink.ts
│   │   └── useInstallPrompt.ts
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
│   │   ├── backup.test.ts
│   │   ├── backup.ts
│   │   ├── calendar.test.ts
│   │   ├── calendar.ts
│   │   ├── download.ts
│   │   ├── generation.test.ts
│   │   ├── generation.ts
│   │   ├── manualBuilder.test.ts
│   │   ├── manualBuilder.ts
│   │   ├── pathEditing.test.ts
│   │   ├── pathEditing.ts
│   │   ├── pathExport.test.ts
│   │   ├── pathExport.ts
│   │   ├── progress.test.ts
│   │   ├── progress.ts
│   │   ├── today.test.ts
│   │   └── today.ts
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
│   │   ├── syncPlan.ts
│   │   ├── unsyncedChanges.test.ts
│   │   └── unsyncedChanges.ts
│   ├── App.tsx
│   ├── androidFileProvider.test.ts
│   ├── csp.test.ts
│   ├── csp.ts
│   ├── index.css
│   ├── main.tsx
│   ├── version.ts
│   └── vite-env.d.ts
├── .ai                                           # Ogen-ai submodule — the shared source of rules, skills and the ai-sync…
├── .ai-sync-state.json                           # Which generated files ai-sync owns, so a re-run never overwrites a…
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
