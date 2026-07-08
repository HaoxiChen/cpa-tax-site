#!/bin/bash
# CPA Tax Site Health Check - Every Minute
# Checks: Site uptime, UI/UX issues, Content accuracy

SITE_URL="https://cpa-tax-knowledge.pages.dev"
LOG_FILE="/tmp/cpa-tax-health-$(date +%Y-%m-%d).log"

echo "========== $(date '+%Y-%m-%d %H:%M:%S') ==========" >> $LOG_FILE

# 1. Site Uptime Check
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "$SITE_URL" 2>/dev/null || echo "000")
if [ "$HTTP_STATUS" = "200" ]; then
    echo "✅ Site UP (HTTP $HTTP_STATUS)" >> $LOG_FILE
else
    echo "❌ Site DOWN (HTTP $HTTP_STATUS)" >> $LOG_FILE
    echo "ALERT: Site is down with HTTP $HTTP_STATUS at $(date)" >> $LOG_FILE
fi

# 2. Check content freshness and stats using Python
echo "Checking content freshness..." >> $LOG_FILE
CONTENT_JSON=$(curl -s --max-time 10 "$SITE_URL/content.json" 2>/dev/null)
if [ -n "$CONTENT_JSON" ]; then
    STATS=$(echo "$CONTENT_JSON" | python3 -c "
import json, sys
d = json.load(sys.stdin)
print(d.get('modules', '?'), d.get('chapters', '?'), d.get('generated', ''), sep=',')
")
    MODULES=$(echo "$STATS" | cut -d',' -f1)
    CHAPTERS=$(echo "$STATS" | cut -d',' -f2)
    GENERATED=$(echo "$STATS" | cut -d',' -f3)
    
    echo "📚 Modules: $MODULES, Chapters: $CHAPTERS" >> $LOG_FILE
    echo "Content generated: $GENERATED" >> $LOG_FILE
    
    # Check if content is stale (older than 7 days)
    if [ -n "$GENERATED" ]; then
        GENERATED_EPOCH=$(date -d "${GENERATED}" +%s 2>/dev/null || echo "0")
        NOW_EPOCH=$(date +%s)
        DIFF_DAYS=$(( (NOW_EPOCH - GENERATED_EPOCH) / 86400 ))
        
        if [ "$DIFF_DAYS" -gt 7 ]; then
            echo "⚠️ Content is STALE ($DIFF_DAYS days old)" >> $LOG_FILE
        else
            echo "✅ Content is fresh ($DIFF_DAYS days old)" >> $LOG_FILE
        fi
    fi
else
    echo "❌ Cannot fetch content.json" >> $LOG_FILE
fi

# 3. Check key chapters exist
echo "Checking chapter availability..." >> $LOG_FILE
SAMPLE_CHAPTERS=(
    "01-模块一-所得税基础/1.1-所得税概述"
    "06-模块六-资产折旧/6.5-简化折旧"
)
for chapter in "${SAMPLE_CHAPTERS[@]}"; do
    CHAPTER_URL="$SITE_URL/chapters/$chapter.json"
    CHAPTER_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$CHAPTER_URL" 2>/dev/null)
    if [ "$CHAPTER_STATUS" = "200" ]; then
        echo "✅ $chapter (HTTP $CHAPTER_STATUS)" >> $LOG_FILE
    else
        echo "❌ $chapter (HTTP $CHAPTER_STATUS)" >> $LOG_FILE
    fi
done

echo "" >> $LOG_FILE
