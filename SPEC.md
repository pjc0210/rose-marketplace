# Rose Marketplace: Spec

## 1. Problem
Currently, there's always a lot of items that go to waste at the end of the year on campus. Seniors are busy with graduation and tend to not be able to bring larger items with them, and a lot of students find selling items too much of a hassle and sometimes a safety concern (i.e. Facebook Marketplace). These items tend to end up in the dumpster, or as "free to take" items in the residence hall lobbies, which not only clutters up the space, but also usually ends up getting thrown out as the people that might need them don't realize they're there. Students do buy and sell used items through scattered group chats, but it's not widely accessible, and listings often get buried. I want to create this platform to allow students to easily match buyers to sellers and reduce the amount of waste and hassle that students have to deal with at the end of the year.

## 2. Users
- Who: current students and faculty who can sign in through Rosefire (no alumni in v1)
- Buyer: finds items and contacts sellers
- Seller: posts and manages listings
- Admin: handles reports and removes listings

## 3. MVP features
### 1. Sign-up
- [ ] Users sign in with Rosefire; the server verifies its token before starting a session
- [ ] Only verified @rose-hulman.edu emails can register
- [ ] Failed or ineligible sign-ins see a clear error
- [ ] Fallback if Rosefire is unavailable or not approved: a one-time code sent to a @rose-hulman.edu email

### 2. Listings
- [ ] Seller can create, edit, delete and mark as sold or pending
- [ ] Requires title, description, price, category, tags, condition and 1-5 photos
- [ ] Price can be $0 (free items)
- [ ] Pressing a photo enlarges it, for buyers and sellers
- [ ] Listings expire after 90 days unless the seller renews them
- [ ] Only the owner or an admin can edit or delete

### 3. Browse and search
- [ ] Filter by keyword, category, tags, and price
- [ ] Sold items are hidden by default
- [ ] Expired, hidden and removed listings never appear in the feed

### 4. Contact seller
- [ ] An "I'm interested" button opens a prefilled email or Teams message to the seller
- [ ] Seller name and email are visible only to signed-in users

### 5. Reporting
- [ ] Users can report a listing, once per listing
- [ ] A listing is hidden automatically after reports from 5 different users
- [ ] Admins can dismiss reports, which restores the listing and resets the count
- [ ] Admins can remove reported listings
- [ ] Admins can un-remove an admin-deleted listing within 7 days

## 4. Out of scope for v1
Payments, shipping, ratings, push notifications, in-app chat, automated emails to sellers (possible next step)

## 5. Data
- User: id, email, name, role
- Listing: id, seller_id, title, description, price, category, condition, status, created_on, expires_at, removed_at, removed_by
- Photo: id, listing_id, storage_path, position
- Report: id, listing_id, reporter_id, reason, status, created_on (one per user per listing)
- Tag: id, name
- ListingTag: listing_id, tag_id

Listing status is `active`, `pending`, `sold`, `hidden` (by reports) or `removed` (by an admin). A listing is expired once `expires_at` passes. `removed_at` sets the 7-day restore window.

## 6. Screens
Login/Signup, Feed/Explore, Listing detail, New/Edit listing, My listings, Admin reports

## 7. Constraints
- Progressive Web App (installable) to start, may develop into mobile app later on
- Listings visible only to signed-in users
- Budget: $0-10/month
- Launch: before spring 2027 move-out
- Stack: Next.js, TypeScript, Supabase (Postgres, Auth, Storage), hosted on Vercel
- Supabase free tier: 500 MB database, 1 GB photos, no automatic backups, and projects pause after a week of inactivity. The next tier is $25/month, over budget.

## 8. Rules and security
- Logged-out visitors see nothing but the login page
- Permissions are enforced on the server or database, not just hidden in the UI
- Limit photo size and file type; compress photos before upload
- Strip GPS and other metadata from photos
- Photos are private to signed-in users
- The first admin is set directly in the database, never through the app
- No secrets in Git

## 9. Done when
- A new user can sign up and post an item in under 3 minutes
- Tests prove users can't edit each other's listings
- 5 real students have tried it

## 10. Open questions
- Will CSSE (csseadmin@rose-hulman.edu) approve this project for Rosefire?
- Who renews the Rosefire registration? Student-generated tokens last only one year.
- When do graduating seniors lose Rosefire access? It could be during move-out.
- Does Rosefire's popup sign-in work in an installed PWA, especially on iPhone?
- Do Vercel's free plan terms allow this project?
- How long after a listing expires should its photos be deleted?
