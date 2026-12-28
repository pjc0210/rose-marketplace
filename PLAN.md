# Rose Marketplace: Build Plan

Builds what is described in [SPEC.md](SPEC.md) with Next.js, TypeScript and Supabase, hosted on Vercel.

## Time estimate

These are rough estimates, assuming Claude Code writes the code and you review it.

- **Claude's time:** writing code, running tests and fixing what they catch
- **Your time:** accounts, reviews, phone testing, students and promotion

| Milestone | Claude | You | Waiting on others |
|---|---|---|---|
| 1. Foundation | 20-40 min | 1-2 h | None |
| 2. Listings | 20-40 min | 1-2 h | None |
| 3. Browse and contact | 15-30 min | 30-60 min | None |
| 4. Sign-in and safety | 30-60 min | 1-2 h | CSSE's reply (unknown) |
| 5. Pilot | 20-40 min | 2-4 h | 3-7 days for students to try it |
| 6. Launch | 20-40 min | 2-3 h | None |
| **Total** | **About 2-4 h** | **About 8-14 h** | **Pilot, plus any CSSE delay** |

At 1-2 hours of your time a day, that is about 2-3 weeks including the pilot. Your time and the waiting set the pace, not the coding. To go faster, email CSSE and line up pilot students now.

## Start now

- [ ] Email csseadmin@rose-hulman.edu about project approval, token renewal and when seniors lose access
- [ ] Ask 5 students to join the pilot
- [ ] Check that Vercel's free plan terms allow this project
- [ ] Once a test app can be registered, test Rosefire's popup in an installed PWA on an iPhone

## Milestones

### 1. Foundation
- [x] App skeleton
- [x] Private test deployment
- [x] Database tables and permission rules
- [x] Automated tests on every push
- [x] Emailed-code sign-in for development

**Done when:** tests prove users can't edit each other's listings, and logged-out visitors see only the login page.

### 2. Listings
- [x] Create, edit, delete and mark as pending or sold
- [x] My listings page
- [x] Photo upload with compression, size and type limits, and GPS removal
- [x] Press a photo to enlarge it

**Done when:** you can post an item with 5 photos from a phone in under 3 minutes.

### 3. Browse and contact
- [x] Feed and listing page, with photos that enlarge
- [x] Keyword search, plus category, tag and price filters
- [x] "I'm interested" button with a prefilled email or Teams message

**Done when:** a second user can find an item and open a message to its seller.

### 4. Sign-in and safety
- [ ] Final sign-in method (see the decision below)
- [x] Reports, with auto-hide after 5 different reporters
- [x] Admin page: dismiss reports, remove listings, restore within 7 days

**Done when:** five different reporters hide a listing, an admin can restore it, and the final sign-in method works on iPhone and Android.

### 5. Pilot
- [ ] Renewing listings, which last 90 days
- [ ] Installable app
- [ ] Database and photo backups, and error tracking
- [ ] 5 real students try it

**Done when:** all 5 have posted an item, and any blocking problems are fixed.

### 6. Launch
- [ ] Fix pilot feedback
- [ ] Security review
- [ ] Add real listings from pilot users and seniors before promoting
- [ ] Promote on campus, and ask Residence Life to share it

**Done when:** sign-ups are open and the feed already has real listings.

After launch, stick to fixes, moderation and watching photo storage.

## Sign-in decision

Decide when milestone 3 is done. If CSSE hasn't approved Rosefire by then, or the iPhone test fails, launch with emailed codes.

That fallback needs an outside email service and probably a domain. Check that codes reach Rose inboxes before the pilot. It could also admit staff or anyone else with a @rose-hulman.edu address.

## If time runs short

Cut in this order:
1. Teams messages (keep email)
2. One-tap renewal (sellers can repost)
3. The admin page (moderate from the Supabase dashboard)

Don't cut permission tests, reporting, GPS removal or the pilot.
