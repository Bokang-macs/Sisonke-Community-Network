# 01 — Modular PHP 8 Architecture

*Vision: Learn. Share. Grow. — Together We Build Stronger Communities.*

## Runtime Stack
- **PHP 8.2+** with strict typing, PDO MySQL/MariaDB support (`config/database.php`), and atomic `flock()` persistent fallback (`storage/sisonke_db.json`).
- **Four Role-Isolated Actor Portals** (`actors/members/`, `actors/donators/`, `actors/volunteers/`, `admin/`) alongside the unified interactive hub (`index.php` -> `public/index.html`).
- **Seven Domain Services** (`services/`): `MatchingService`, `VolunteerMatchingService`, `GeolocationService`, `NotificationService`, `SafetyReportingService`, `FraudDetectionService`, and `ThreatIntelligenceService`.
- **Shared Category Taxonomy** (`config/constants.php`): Normalizes `food`, `clothing`, `school_supplies` (`uniforms`, `school_uniforms`), `hygiene`, `household`, and `water` cleanly.
