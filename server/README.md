# StraightLiner API

API for the StraightLiner platform - serving straight line mission enthusiasts.

# Run
docker-compose -f docker-compose.prod.yml up -d --build

# Stop
docker-compose -f docker-compose.prod.yml down -v

# Backup the database
docker-compose -f docker-compose.prod.yml exec db pg_dump -U straightliner straightliner_db > backups/backup-$(date +%Y%m%d_%H%M%S).sql

# Restore and auto-migrate
```bash
## Recreate database
docker-compose -f docker-compose.prod.yml exec -T db psql -U straightliner -d postgres -c "DROP DATABASE IF EXISTS straightliner_db_prod;"
docker-compose -f docker-compose.prod.yml exec -T db psql -U straightliner -d postgres -c "CREATE DATABASE straightliner_db_prod;"
## Restore backup
docker-compose -f docker-compose.prod.yml exec -T db psql -U straightliner straightliner_db_prod < backups/backup.sql
## Apply any new migrations
docker-compose -f docker-compose.prod.yml exec -T api alembic upgrade head
```
