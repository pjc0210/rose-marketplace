# Rose Marketplace: Spec

## 1. Problem
Currently, there's always a lot of items that go to waste at the end of the year on campus. Seniors are busy with graduation and tend to not be able to bring larger items with them, and a lot of students find selling items too much of a hassle and sometimes a safety concern (i.e. Facebook Marketplace). These items tend to end up in the dumpster, or as "free to take" items in the residence hall lobbies, which not only clutters up the space, but also usually ends up getting thrown out as the people that might need them don't realize they're there. Students do buy and sell used items through scattered group chats, but it's not widely accessible, and listings often get buried. I want to create this platform to allow students to easily match buyers to sellers and reduce the amount of waste and hassle that students have to deal with at the end of the year.

## 2. Users
- Who: students with a verified @rose-hulman.edu email (there's a Rose Firebase system I could explore)
- Buyer: finds items and contacts sellers
- Seller: posts and manages listings
- Admin: handles reports and removes listings

## 3. MVP features
### 1. Sign-up
- [ ] Only verified @rose-hulman.edu emails can register
- [ ] Other domains see a clear error

### 2. Listings
- [ ] Seller can create, edit, delete and mark as sold
- [ ] Requires title, price, category, tags, condition and 1-5 photos
- [ ] Only the owner or an admin can edit or delete

### 3. Browse and search
- [ ] Filter by keyword, category, tags, and price
- [ ] Sold items are hidden by default

### 4. Contact seller
- [ ] TBD: in-app chat or reveal seller name/email

### 5. Reporting
- [ ] Users can report a listing
- [ ] Admins can remove reported listings
- [ ] Admins can un-remove an admin-deleted listing within 7 days

## 4. Out of scope for v1
Payments, shipping, ratings, push notifications

## 5. Data
- User: id, email, name, role
- Listing: id, seller_id, title, price, category, condition, tags, status, created_on
- Photo: id, listing_id, url
- Report: id, listing_id, reporter_id, reason, status
- Tag: id, name

## 6. Screens
Login/Signup, Feed/Explore, Listing detail, New/Edit listing, My listings, Admin reports

## 7. Constraints
- Progressive Web App (installable) to start, may develop into mobile app later on
- Listings visible only to signed-in users
- Budget: $0-10/month
- Stack: TBD (considering Next.js, TypeScript, Supabase)

## 8. Rules and security
- Logged-out visitors see nothing but the login page
- Permissions are enforced on the server or database, not just hidden in the UI
- Limit photo size and file type
- No secrets in Git

## 9. Done when
- A new user can sign up and post an item in under 3 minutes
- Tests prove users can't edit each other's listings
- 5 real students have tried it

## 10. Open questions
- Can alumni or staff join?
- Do listings expire?
- Should buyers and sellers contact each other in chat or is that too much hassle? Would it be better to tell them to reach out in Teams/email instead? But Rose-Hulman has a lot of introverts and I'm scared they'll be less likely to reach out out-of-platform. Revealing email may be a better options for v1.