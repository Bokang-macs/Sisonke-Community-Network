# Deploy to InfinityFree
1. phpMyAdmin: select your InfinityFree database (name shown in the control panel), import `database/schema.sql`, then `database/demo.sql` (empty database, once only).
2. File Manager/FTP: upload everything inside this folder to `htdocs`, including `.env` and `.htaccess`.
3. Open the site and sign in. Live data is kept in table `app_state`; re-uploading files does not erase it.
4. After changing the MySQL password in InfinityFree, update `DB_PASS` in `.env`.
