# Postora

Postora is a modified version of [Postiz](https://github.com/gitroomhq/postiz-app), a social media scheduling tool.
It is run by Precise ([precise.com.np](https://precise.com.np)). It is not made, run or endorsed by the Postiz team.

**Licence:** GNU AGPL-3.0, the same as Postiz. See [LICENSE](LICENSE). Original copyright stays with the Postiz authors.

## What was changed

| Date | Based on | Changes |
|---|---|---|
| 2026-12-24 | Postiz v2.31.0 | Own name, logo and legal links. Sign-up page without the Postiz user count and testimonials. Rate limits on sign-up, log-in and password reset. 95 MB video limit and an optional storage quota per workspace (`MEDIA_QUOTA_MB`). Source code link in the app. |
| 2026-12-24 | Postiz v2.31.0 | New logo, colours, sign-in page and menu. Light theme by default. |
| 2026-12-24 | Postiz v2.31.0 | Clearer calendar, channels, settings, media and admin screens. Correct upload limits in the app. The Agent page is hidden when no AI key is set. |
| 2026-12-24 | Postiz v2.31.0 | New administrator bar, clearer first screen, and the calendar opens at the current time. |

The first two sets of changes are made by [`postora/rebrand.py`](postora/rebrand.py). Later changes are normal commits on top of it.

## Move to a new Postiz release

1. Check out the new Postiz tag on a new branch, and copy in `postora/`, `README.md` and `.github/workflows/postora.yml`.
2. Run `python3 postora/rebrand.py vX.Y.Z-postora.1`. It stops if Postiz changed code that it edits. Then cherry-pick the later commits.
3. Add a line to the table above, commit, and push the tag `vX.Y.Z-postora.1`. GitHub builds the image.
