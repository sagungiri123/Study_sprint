# Moving from the existing planner

The current ChatGPT-hosted planner and this Google-authenticated application have separate identity and storage systems. There is no automatic account linking or transfer of private records.

1. Open the existing private planner while signed in as its owner.
2. In its settings, export the study-plan JSON backup. Keep an untouched copy.
3. Configure this project and sign in with the Google email on your allowlist.
4. Open settings and choose **Import study-plan backup**. Review the number of exam sessions and confirm replacement. Version-1 and version-2 planner backups are supported.
5. Wait for the saved status, reload and verify your routine, custom subjects, topic progress, daily blocks and scores.
6. Download the original past-paper files from the old planner, then upload them into the corresponding semesters in the new app. Re-enter the desired subject/year/type labels.

Import replaces the target account's study sessions after confirmation; export a backup first if that account already has work. It does not delete or overwrite the account's existing Cloudinary papers. JSON backups contain planner data only, not past-paper binaries or Google/Cloudinary credentials.

The existing private website remains on its original stack until you deliberately move hosting. Source code in this package does not contain another user's data or live provider credentials.
