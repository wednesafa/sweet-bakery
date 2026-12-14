
#!/bin/bash

set -e

cd ~/sweet-bakery

ACTIVE_SHARDS=$(grep '^ACTIVE_SHARDS=' .env | cut -d '=' -f2)
DB_PASSWORD=$(grep '^DB_PASSWORD=' .env | cut -d '=' -f2)

if [[ ! "$ACTIVE_SHARDS" =~ ^[1-3]$ ]]; then
    echo "ACTIVE_SHARDS harus bernilai 1, 2, atau 3"
    exit 1
fi

echo "Mengatur konfigurasi $ACTIVE_SHARDS shard..."

for SHARD_ID in 1 2 3
do
    echo "Menyiapkan Shard $SHARD_ID..."

    {
        echo "SET @ACTIVE_SHARDS = $ACTIVE_SHARDS;"
        echo "SET @SHARD_ID = $SHARD_ID;"
        cat database/seed.sql
    } | docker exec -i bakery-shard$SHARD_ID \
        mysql -uroot -p"$DB_PASSWORD"

done

echo ""
echo "Konfigurasi selesai!"
echo "Jumlah shard aktif: $ACTIVE_SHARDS"
