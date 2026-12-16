# Deploy to InfinityFree

This package is prepared for deployment to InfinityFree shared PHP hosting. The live site runs on the hosting provider's PHP and MySQL services; no local server stack is required after deployment.

## 1. Create the database

In the InfinityFree control panel, open **MySQL Databases**. The screenshot supplied for this task shows the following values:

- MySQL host: `sql110.infinityfree.com`
- Port: `3306`
- MySQL username: `if0_43673992`
- Database: `if0_43673992_sisonkecommunitynet`

Use the current MySQL password shown or set in your panel; it is intentionally not embedded in this ZIP. In phpMyAdmin, select the database and import `database/schema.sql`, then import `database/demo.sql`. Use a clean/empty database for the initial import.

## 2. Configure the app

1. Upload the private `.env` file separately, preferably one directory above `htdocs`. If the host only permits uploads into `htdocs`, place it there; `.htaccess` blocks direct access. The app ZIP intentionally excludes live credentials. `.env.infinityfree.example` is a sanitized template only.
2. If the API reports MySQL error `1045`, reset/copy the current database password from InfinityFree's MySQL Databases panel and replace `DB_PASS`. Confirm the database username and name match the panel exactly; that error means MySQL rejected the credentials.
3. Keep the `.env` file private and ensure it remains protected by `.htaccess`. Replace exposed API keys and session/ID secrets before public use.
4. Keep `TRUST_HTTPS=true` only when the site opens successfully over HTTPS.

The secrets in `.env` are protected from direct web access by the supplied `.htaccess`. Never share a configured `.env` file publicly.

## 3. Upload the whole app

Upload the **contents** of this project folder into the hosting account's `htdocs` directory, preserving every subfolder and hidden file such as `.htaccess`. Do not upload a nested `Sisonke_htdocs_updated` directory unless you intend the site to live at that subpath. Then open the domain over HTTPS.

## Hosting notes

- InfinityFree MySQL is for PHP running on the same hosting account. Connect using the `sql110.infinityfree.com` hostname from PHP; external desktop database clients cannot connect directly.
- InfinityFree's current free-hosting rollout is PHP 8.4. PHP, HTML, and JavaScript files must stay below 1 MB each; `.htaccess` files must stay below 10 kB. The supplied app files were kept separate and should be uploaded as files/folders into `htdocs`.
- The app stores live application state in the MySQL `app_state` table. The relational schema and demo seed are also included.
- PHP mail and cron jobs may not be available on the free plan. In-app notifications remain available; optional email/AI integrations require their own configured services and can be left blank.
- I prepared the project package; it has not been uploaded to your hosting account.
