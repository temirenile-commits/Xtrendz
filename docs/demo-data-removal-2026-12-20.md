# Front-end demo data removal (index.html)

Removed hardcoded data that had no backend origin (fake people, posts, comments, reels, tracks, marketplace shops/products/orders/reviews, call history, stats, subscriptions, notifications).

Screens backed by an existing table now show a skeleton while loading, then real rows, then an empty state or an error with Retry:
Followers, Following, Discover people, Story management (own stories, real delete), User management and Admin dashboard counts.

Screens with no backend yet (music, groups, marketplace catalogue, payments admin, nearby devices) show a plain empty state instead of fake content.
A safety net wraps every screen so missing data renders an empty state instead of breaking navigation.

Kept on purpose: platform pricing and config (seller pass, gift catalogue, fee percentages, tier names).
Not changed: `Xtrend.html` (older prototype copy).
