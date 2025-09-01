class GoogleSheetsService {
    constructor() {
        this.apiKey = CONFIG.GOOGLE_SHEETS_API_KEY || '';
        this.isAvailable = !!this.apiKey;
    }

    async loadSheetData(spreadsheetId, range = 'A:D') {
        if (!this.isAvailable) {
            throw new Error('Google Sheets API key not configured');
        }

        try {
            const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?key=${this.apiKey}`;
            
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`Google Sheets API error: ${response.status}`);
            }

            const data = await response.json();
            return this.parseSheetData(data.values);

        } catch (error) {
            console.error('Google Sheets API Error:', error);
            throw error;
        }
    }

    parseSheetData(values) {
        if (!values || values.length === 0) {
            return [];
        }

        const meals = [];
        const headers = values[0];
        
        // Find column indices
        const dateCol = this.findColumnIndex(headers, ['날짜', 'date', '날자']);
        const dayCol = this.findColumnIndex(headers, ['요일', 'day', '요일']);
        const nameCol = this.findColumnIndex(headers, ['이름', 'name', '사람']);
        const dishCol = this.findColumnIndex(headers, ['식당', 'dish', 'restaurant', '메뉴', '음식']);

        // Process data rows
        for (let i = 1; i < values.length; i++) {
            const row = values[i];
            
            if (row.length >= 4) {
                const date = this.normalizeDate(row[dateCol]?.trim());
                const day = row[dayCol]?.trim();
                const name = row[nameCol]?.trim();
                const dish = row[dishCol]?.trim();

                if (date && day && name && dish) {
                    meals.push({
                        date: date,
                        day: day,
                        name: name,
                        dish: dish,
                        dateObj: new Date(date),
                        source: 'google-sheets'
                    });
                }
            }
        }

        return meals;
    }

    findColumnIndex(headers, possibleNames) {
        for (let i = 0; i < headers.length; i++) {
            const header = headers[i]?.toLowerCase() || '';
            for (const name of possibleNames) {
                if (header.includes(name.toLowerCase())) {
                    return i;
                }
            }
        }
        return -1;
    }

    normalizeDate(dateStr) {
        if (!dateStr) return null;

        // Handle MM.DD format
        if (dateStr.match(/^\d{2}\.\d{2}$/)) {
            return `2023-${dateStr.replace('.', '-')}`;
        }

        // Handle MM/DD format
        if (dateStr.match(/^\d{1,2}\/\d{1,2}$/)) {
            const [month, day] = dateStr.split('/');
            return `2023-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        }

        // Handle YYYY-MM-DD format (already correct)
        if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
            return dateStr;
        }

        // Try parsing as date and reformatting
        try {
            const parsed = new Date(dateStr);
            if (!isNaN(parsed.getTime())) {
                return parsed.toISOString().split('T')[0];
            }
        } catch (e) {
            console.warn('Could not parse date:', dateStr);
        }

        return null;
    }

    extractSpreadsheetId(url) {
        // Extract spreadsheet ID from Google Sheets URL
        const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
        return match ? match[1] : url; // Return as-is if not a URL (assume it's already an ID)
    }

    generateShareableURL(spreadsheetId, range = 'A:D') {
        return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit#gid=0`;
    }

    // Helper method to test if a sheet is publicly accessible
    async testSheetAccess(spreadsheetId) {
        try {
            await this.loadSheetData(spreadsheetId, 'A1:D1');
            return true;
        } catch (error) {
            return false;
        }
    }
}

// Export instructions for Google Sheets
const GOOGLE_SHEETS_INSTRUCTIONS = {
    export: {
        title: "🔗 Google Sheets에서 데이터 내보내기",
        steps: [
            "1. Google Sheets에서 데이터 선택 (A열~D열)",
            "2. 파일 > 다운로드 > 쉼표로 구분된 값(.csv)",
            "3. 다운로드된 CSV 파일을 여기에 업로드"
        ]
    },
    
    sharing: {
        title: "🌐 Google Sheets 직접 연결",
        steps: [
            "1. Google Sheets에서 '공유' 버튼 클릭",
            "2. '링크가 있는 모든 사용자' 권한 설정",
            "3. 링크 복사해서 아래에 입력",
            "4. Google Sheets API 키 필요 (무료)"
        ]
    },

    format: {
        title: "📋 예상 데이터 형식",
        example: `날짜    요일    이름        식당
01.16   월     이세현      우육면간
01.17   화     김지수      타코까리
01.18   수     종운남+지운남  아마야`
    }
};
