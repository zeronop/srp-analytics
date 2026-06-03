'use strict';

document.addEventListener('DOMContentLoaded', function () {

    // ============================================================
    //  LOGIN LOGIC
    // ============================================================
    var APP_PASSWORD = "Srp@2026";
    var loginOverlay = document.getElementById('login-overlay');
    var loginPasswordInput = document.getElementById('login-password');
    var btnLogin = document.getElementById('btn-login');
    var loginError = document.getElementById('login-error');

    function checkLogin() {
        if (localStorage.getItem('seven_eleven_auth') === 'true') {
            if (loginOverlay) loginOverlay.classList.add('hidden');
        } else {
            if (loginOverlay) loginOverlay.classList.remove('hidden');
        }
    }

    if (btnLogin && loginPasswordInput) {
        btnLogin.addEventListener('click', function() {
            if (loginPasswordInput.value === APP_PASSWORD) {
                localStorage.setItem('seven_eleven_auth', 'true');
                loginOverlay.classList.add('hidden');
                loginError.classList.add('hidden');
            } else {
                loginError.classList.remove('hidden');
            }
        });
        loginPasswordInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') btnLogin.click();
        });
    }

    checkLogin();
    
    // ============================================================
    //  BRANDING LOGIC
    // ============================================================
    function applyBranding() {
        var appName = localStorage.getItem('srp_app_name') || 'SRP หจก.สิริพรชัย';
        var appLogo = localStorage.getItem('srp_app_logo') || 'logo.png';
        
        document.title = appName + ' | วิเคราะห์ยอดขาย';
        
        var nameElements = ['login-app-name', 'sidebar-app-name', 'mobile-app-name'];
        nameElements.forEach(function(id) {
            var el = document.getElementById(id);
            if (el) el.textContent = appName;
        });
        
        var logoElements = ['login-logo-img', 'sidebar-logo-img', 'mobile-logo-img'];
        logoElements.forEach(function(id) {
            var el = document.getElementById(id);
            if (el) el.src = appLogo;
        });
    }
    
    applyBranding();

    // ============================================================
    //  SECTION 1: CONSTANTS & CONFIGURATION
    // ============================================================

    var STORAGE_KEY = 'seven_eleven_data';
    var COLORS = {
        green: '#00965E',
        orange: '#F37321',
        red: '#E31837',
        teal: '#00B4D8',
        purple: '#8B5CF6',
        greenLight: 'rgba(0,150,94,0.15)',
        orangeLight: 'rgba(243,115,33,0.15)',
        redLight: 'rgba(227,24,55,0.15)',
        tealLight: 'rgba(0,180,216,0.15)',
        purpleLight: 'rgba(139,92,246,0.15)'
    };

    var EMOJI_DIGITS = {
        '0️⃣': '0', '1️⃣': '1', '2️⃣': '2', '3️⃣': '3', '4️⃣': '4',
        '5️⃣': '5', '6️⃣': '6', '7️⃣': '7', '8️⃣': '8', '9️⃣': '9'
    };

    // Chart instances cache — must destroy before recreating
    var chartInstances = {};

    // ============================================================
    //  SECTION 2: UTILITY HELPERS
    // ============================================================

    function formatMoney(val) {
        if (val == null || isNaN(val)) return '-';
        return Number(val).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function formatPct(val) {
        if (val == null || isNaN(val)) return '-';
        return Number(val).toFixed(1) + '%';
    }

    function formatDateTH(y, m, d) {
        return pad(d) + '/' + pad(m) + '/' + y;
    }

    function pad(n) { return String(n).padStart(2, '0'); }

    function daysInMonth(year, month) {
        return new Date(year, month, 0).getDate();
    }

    function safeNum(v) {
        if (v == null || v === '') return null;
        var n = parseFloat(String(v).replace(/,/g, '').trim());
        return isNaN(n) ? null : n;
    }

    function stripEmojis(str) {
        // Remove emoji sequences but keep Thai, digits, punctuation
        return str.replace(/[\u{1F000}-\u{1FFFF}]|[\u{2600}-\u{27BF}]|[\u{FE00}-\u{FE0F}]|[\u{1F900}-\u{1F9FF}]|[\u{200D}]|[\u{20E3}]|[\u{E0020}-\u{E007F}]|[\u{FE0F}]|[\u{2702}-\u{27B0}]|[\u{23E9}-\u{23F3}]|[\u{23F8}-\u{23FA}]|[\u{2934}-\u{2935}]|[\u{25AA}-\u{25FE}]|[\u{2B05}-\u{2B07}]|[\u{2B1B}-\u{2B1C}]|[\u{3030}]|[\u{303D}]|[\u{3297}]|[\u{3299}]|[⭐✨⚡☀️🌝🌞🌤🪷🌈🌵🌩️☕🛵📱🌶️💰🔥❤️💚💛🧡💜🤍🖤💙🤎❗✅❌⬆️⬇️➡️⬅️]/gu, '');
    }

    function replaceEmojiDigits(str) {
        var result = str;
        Object.keys(EMOJI_DIGITS).forEach(function (emoji) {
            // Handle both single emoji and keycap sequences
            result = result.split(emoji).join(EMOJI_DIGITS[emoji]);
        });
        // Also handle individual keycap components
        result = result.replace(/(\d)\uFE0F?\u20E3/g, '$1');
        return result;
    }

    function el(id) { return document.getElementById(id); }

    function qs(sel) { return document.querySelector(sel); }

    function qsa(sel) { return document.querySelectorAll(sel); }

    function show(elem) { if (elem) elem.classList.remove('hidden'); }
    function hide(elem) { if (elem) elem.classList.add('hidden'); }

    function setText(id, text) {
        var e = el(id);
        if (e) e.textContent = text;
    }

    function setHTML(id, html) {
        var e = el(id);
        if (e) e.innerHTML = html;
    }

    function calculateNightShift(dd) {
        if (!dd || !dd.daily || !dd.morning || !dd.afternoon) return null;

        var m = dd.morning;
        var a = dd.afternoon;
        var d = dd.daily;

        var getVal = function(obj, key) {
            return (obj && obj[key] != null) ? obj[key] : 0;
        };

        var sales = getVal(d, 'sales') - (getVal(m, 'sales') + getVal(a, 'sales'));
        var card = getVal(d, 'card') - (getVal(m, 'card') + getVal(a, 'card'));
        var total = getVal(d, 'total') - (getVal(m, 'total') + getVal(a, 'total'));
        var customers = getVal(d, 'customers') - (getVal(m, 'customers') + getVal(a, 'customers'));
        var walletAmount = getVal(d, 'walletAmount') - (getVal(m, 'walletAmount') + getVal(a, 'walletAmount'));
        var cafeAmount = getVal(d, 'cafeAmount') - getVal(a, 'cafeAmount'); // Cafe is continuous (Daily - Afternoon)
        var cafeCups = getVal(d, 'cafeCups') - getVal(a, 'cafeCups');
        var deliveryAmount = getVal(d, 'deliveryAmount') - (getVal(m, 'deliveryAmount') + getVal(a, 'deliveryAmount'));
        var deliveryBills = getVal(d, 'deliveryBills') - (getVal(m, 'deliveryBills') + getVal(a, 'deliveryBills'));

        var perHead = customers > 0 ? total / customers : 0;
        var walletPct = total > 0 ? (walletAmount / total * 100) : 0;

        return {
            sales: sales,
            card: card,
            total: total,
            customers: customers,
            perHead: perHead,
            walletAmount: walletAmount,
            walletPct: walletPct,
            cafeAmount: cafeAmount,
            cafeCups: cafeCups,
            deliveryAmount: deliveryAmount,
            deliveryBills: deliveryBills
        };
    }

    function getDayCafe(dd) {
        if (!dd) return { amount: 0, cups: 0 };
        if (dd.daily && dd.daily.cafeAmount != null) {
            return { amount: dd.daily.cafeAmount, cups: dd.daily.cafeCups || 0 };
        }
        if (dd.afternoon && dd.afternoon.cafeAmount != null) {
            return { amount: dd.afternoon.cafeAmount, cups: dd.afternoon.cafeCups || 0 };
        }
        if (dd.morning && dd.morning.cafeAmount != null) {
            return { amount: dd.morning.cafeAmount, cups: dd.morning.cafeCups || 0 };
        }
        return { amount: 0, cups: 0 };
    }

    // ============================================================
    //  SECTION 3: DATA STORE (localStorage)
    // ============================================================

    function getStore() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) { /* ignore */ }
        return createDefaultStore();
    }

    function createDefaultStore() {
        return {
            stores: {},
            settings: {
                defaultStore: '',
                targets: { '2026-06': 2500000 },
                walletTarget: 20,
                simTarget: 3,
                gotTarget: 2000
            }
        };
    }

    function saveStore(data) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }

    function getSettings() {
        return getStore().settings || createDefaultStore().settings;
    }

    function saveSettings(settings) {
        var data = getStore();
        data.settings = Object.assign({}, data.settings, settings);
        saveStore(data);
    }

    function getStoreData(storeCode) {
        var data = getStore();
        if (!data.stores[storeCode]) return null;
        return data.stores[storeCode];
    }

    function getDefaultStoreCode() {
        var data = getStore();
        if (data.settings.defaultStore) return data.settings.defaultStore;
        var codes = Object.keys(data.stores);
        return codes.length > 0 ? codes[0] : '';
    }

    function saveDayData(storeCode, storeName, year, month, day, shiftType, parsed) {
        var data = getStore();
        if (!data.stores[storeCode]) {
            data.stores[storeCode] = { name: storeName || storeCode, data: {} };
        }
        if (storeName && storeName !== storeCode) {
            data.stores[storeCode].name = storeName;
        }
        var s = data.stores[storeCode].data;
        if (!s[year]) s[year] = {};
        if (!s[year][month]) s[year][month] = {};
        if (!s[year][month][day]) s[year][month][day] = {};
        s[year][month][day][shiftType] = parsed;

        // Update default store if not set
        if (!data.settings.defaultStore) {
            data.settings.defaultStore = storeCode;
        }

        saveStore(data);
    }

    function getMonthData(storeCode, year, month) {
        var data = getStore();
        if (!data.stores[storeCode]) return {};
        var s = data.stores[storeCode].data;
        if (!s || !s[year] || !s[year][month]) return {};
        return s[year][month];
    }

    // ============================================================
    //  SECTION 4: TEXT PARSER — Thai LINE Message Parser
    // ============================================================

    function parseAllMessages(text) {
        var results = [];
        if (!text || !text.trim()) return results;

        // Split text into segments by detecting message headers
        var segments = splitMessages(text);

        segments.forEach(function (seg) {
            try {
                var parsed = parseSingleMessage(seg.text, seg.type);
                if (parsed) {
                    parsed._type = seg.type;
                    results.push(parsed);
                }
            } catch (e) {
                console.warn('Parse error for segment:', e, seg);
            }
        });

        return results;
    }

    function splitMessages(text) {
        var lines = text.split('\n');
        var segments = [];
        var currentLines = [];
        var currentType = null;

        function flushSegment() {
            if (currentType && currentLines.length > 0) {
                segments.push({
                    type: currentType,
                    text: currentLines.join('\n')
                });
            }
            currentLines = [];
            currentType = null;
        }

        for (var i = 0; i < lines.length; i++) {
            var line = lines[i];
            var detectedType = detectMessageType(line);

            if (detectedType) {
                flushSegment();
                currentType = detectedType;
                currentLines.push(line);
            } else if (currentType) {
                currentLines.push(line);
            } else {
                // Lines before first header — try to detect type from content
                currentLines.push(line);
            }
        }
        flushSegment();

        // If no segments found, try to parse entire text as single message
        if (segments.length === 0 && text.trim()) {
            var type = 'unknown';
            if (/ผลัดเช้า/.test(text)) type = 'morning';
            else if (/ผลัดบ่าย/.test(text)) type = 'afternoon';
            else if (/สิ้นวัน|ตารางรายผลัด/.test(text)) type = 'daily';
            segments.push({ type: type, text: text });
        }

        return segments;
    }

    function detectMessageType(line) {
        if (/ผลัดเช้า/.test(line)) return 'morning';
        if (/ผลัดบ่าย/.test(line)) return 'afternoon';
        if (/สิ้นวัน|ตารางรายผลัด/.test(line)) return 'daily';
        return null;
    }

    function parseSingleMessage(text, type) {
        if (type === 'morning' || type === 'afternoon') {
            return parseShiftMessage(text, type);
        } else if (type === 'daily') {
            return parseDailySummary(text);
        }
        return null;
    }

    function parseShiftMessage(text, shiftType) {
        var lines = text.split('\n').map(function (l) { return l.trim(); });
        var result = {
            storeCode: '',
            storeName: '',
            date: null,
            sales: null,
            card: null,
            total: null,
            customers: null,
            perHead: null,
            walletAmount: null,
            walletPct: null,
            cafeAmount: null,
            cafeCups: null,
            deliveryAmount: null,
            deliveryBills: null
        };

        for (var i = 0; i < lines.length; i++) {
            var line = stripEmojis(lines[i]).trim();
            var rawLine = lines[i];

            // Date — DD/MM/YY in parentheses or after วันที่
            if (/วันที่/.test(rawLine) || /\d{1,2}\/\d{1,2}\/\d{2,4}/.test(line)) {
                var dateMatch = rawLine.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})/);
                if (dateMatch) {
                    result.date = convertDate(dateMatch[1], dateMatch[2], dateMatch[3]);
                }
            }

            // Store code — รหัสร้าน
            if (/รหัสร้าน/.test(rawLine)) {
                var storeMatch = line.match(/รหัสร้าน\s*(\d+)/);
                if (storeMatch) result.storeCode = storeMatch[1];
            }

            // ยอดขาย (sales) — but NOT ยอดขายซิม or ยอดขายผลัด
            if (/ยอดขาย\s*=/.test(line) && !/ซิม/.test(line)) {
                result.sales = extractNumber(line);
            }

            // บัตร (card)
            if (/บัตร\s*=/.test(line)) {
                result.card = extractNumber(line);
            }

            // รวม (total) — but not สะสม
            if (/^รวม\s*=|[^ส]รวม\s*=/.test(line) || (line.startsWith('รวม') && /=/.test(line))) {
                result.total = extractNumber(line);
            }

            // ลูกค้า (customers)
            if (/ลูกค้า\s*=/.test(line)) {
                result.customers = extractNumber(line);
            }

            // ต่อหัว (per head)
            if (/ต่อหัว\s*=/.test(line)) {
                result.perHead = extractNumber(line);
            }

            // Wallet — may be on this line or split across two lines
            if (/[Ww]allet/i.test(rawLine)) {
                var walletData = parseWalletLine(rawLine, lines, i);
                if (walletData) {
                    result.walletAmount = walletData.amount;
                    result.walletPct = walletData.pct;
                }
            }

            // All cafe
            if (/[Aa]ll\s*[Cc]afe/i.test(rawLine) || /cafe/i.test(rawLine)) {
                if (/[Cc]afe\s*=/.test(line) || /cafe/i.test(line)) {
                    var cafeData = parseCafeDeliveryLine(line, rawLine, 'cafe');
                    if (cafeData) {
                        result.cafeAmount = cafeData.amount;
                        result.cafeCups = cafeData.count;
                    }
                }
            }

            // Delivery
            if (/[Dd]elivery/i.test(rawLine) && !/บิล|บาท/.test(rawLine)) {
                // Shift-style: Delivery = amount/bills or Delivery =amount/bills
                var delivData = parseCafeDeliveryLine(line, rawLine, 'delivery');
                if (delivData) {
                    result.deliveryAmount = delivData.amount;
                    result.deliveryBills = delivData.count;
                }
            }
        }

        return result;
    }

    function parseDailySummary(text) {
        var lines = text.split('\n').map(function (l) { return l.trim(); });
        var result = {
            storeCode: '',
            storeName: '',
            date: null,
            sales: null,
            card: null,
            total: null,
            customers: null,
            perHead: null,
            walletAmount: null,
            walletPct: null,
            deductionDailyCost: null,
            deductionDailySales: null,
            deductionAccumCost: null,
            deductionAccumSales: null,
            simTrue: null,
            gotBills: null,
            gotAmount: null,
            deliveryBills: null,
            deliveryAmount: null,
            cafeCups: null,
            cafeAmount: null
        };

        // Parse emoji digits in store code line
        var fullText = replaceEmojiDigits(text);

        // Try to extract store code from emoji digits at beginning
        var storeCodeMatch = fullText.match(/(\d{4,6})\s*(.*?)(?:\n|$)/);
        if (storeCodeMatch) {
            result.storeCode = storeCodeMatch[1];
            var nameCandidate = storeCodeMatch[2].trim();
            if (nameCandidate) {
                result.storeName = stripEmojis(nameCandidate).trim();
            }
        }

        // Parse sections — use context-aware parsing
        var section = 'main'; // main, deductionDaily, deductionAccum, sim, got, delivery, cafe

        for (var i = 0; i < lines.length; i++) {
            var rawLine = lines[i];
            var cleanedLine = stripEmojis(replaceEmojiDigits(rawLine)).trim();

            // Detect sections
            if (/ตัดจ่ายรายวัน/.test(rawLine)) { section = 'deductionDaily'; continue; }
            if (/ตัดจ่ายสะสม/.test(rawLine)) { section = 'deductionAccum'; continue; }
            if (/ยอดขายซิม|ซิมทรู/.test(rawLine)) { section = 'sim'; }
            if (/GOT/.test(rawLine)) { section = 'got'; continue; }
            if (/[Dd]elivery/.test(rawLine)) { section = 'delivery'; continue; }
            if (/[Cc]afe/.test(rawLine) && /☕|cafe/i.test(rawLine)) { section = 'cafe'; continue; }

            // Date
            if (/วันที่/.test(rawLine) || (/\d{1,2}\/\d{1,2}\/\d{2,4}/.test(cleanedLine) && !result.date)) {
                var dateMatch = rawLine.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})/);
                if (dateMatch) {
                    result.date = convertDate(dateMatch[1], dateMatch[2], dateMatch[3]);
                }
            }

            // Store code from รหัสร้าน
            if (/รหัสร้าน/.test(rawLine)) {
                var sm = cleanedLine.match(/รหัสร้าน\s*(\d+)/);
                if (sm) result.storeCode = sm[1];
            }

            // Main section fields
            if (section === 'main') {
                if (/ขายสินค้า\s*=/.test(cleanedLine) || (/ขาย\s*=/.test(cleanedLine) && !/ซิม/.test(cleanedLine) && section === 'main')) {
                    if (/ขายสินค้า/.test(cleanedLine)) {
                        result.sales = extractNumber(cleanedLine);
                    }
                }
                if (/บัตร\s*=/.test(cleanedLine) && section === 'main') {
                    result.card = extractNumber(cleanedLine);
                }
                if (/รวม\s*=/.test(cleanedLine) && section === 'main') {
                    result.total = extractNumber(cleanedLine);
                }
                if (/ลูกค้า\s*=/.test(cleanedLine)) {
                    result.customers = extractNumber(cleanedLine);
                }
                if (/ต่อหัว\s*=/.test(cleanedLine)) {
                    result.perHead = extractNumber(cleanedLine);
                }
            }

            // Wallet — True Wallet
            if (/[Ww]allet|True\s*Wallet/i.test(rawLine)) {
                var walletData = parseWalletLine(rawLine, lines, i);
                if (walletData) {
                    result.walletAmount = walletData.amount;
                    result.walletPct = walletData.pct;
                }
                // Check if value is on next line
                if (result.walletAmount == null && i + 1 < lines.length) {
                    var nextLine = stripEmojis(lines[i + 1]).trim();
                    var wd2 = parseWalletLine(nextLine, lines, i + 1);
                    if (wd2) {
                        result.walletAmount = wd2.amount;
                        result.walletPct = wd2.pct;
                    }
                }
            }

            // Deduction Daily
            if (section === 'deductionDaily') {
                if (/ทุน\s*=/.test(cleanedLine)) {
                    result.deductionDailyCost = extractNumber(cleanedLine);
                }
                if (/ขาย\s*=/.test(cleanedLine)) {
                    result.deductionDailySales = extractNumber(cleanedLine);
                }
            }

            // Deduction Accumulated
            if (section === 'deductionAccum') {
                if (/ทุน\s*=/.test(cleanedLine)) {
                    result.deductionAccumCost = extractNumber(cleanedLine);
                }
                if (/ขาย\s*=/.test(cleanedLine)) {
                    result.deductionAccumSales = extractNumber(cleanedLine);
                }
            }

            // SIM
            if (section === 'sim' && /ซิม/.test(rawLine)) {
                result.simTrue = extractNumber(cleanedLine);
                section = 'main';
            }

            // GOT
            if (section === 'got') {
                if (/บิล\s*=/.test(cleanedLine)) {
                    result.gotBills = extractNumber(cleanedLine);
                }
                if (/บาท\s*=/.test(cleanedLine)) {
                    result.gotAmount = extractNumber(cleanedLine);
                }
            }

            // Delivery (daily summary style)
            if (section === 'delivery') {
                if (/บิล\s*=/.test(cleanedLine)) {
                    result.deliveryBills = extractNumber(cleanedLine);
                }
                if (/บาท\s*=/.test(cleanedLine)) {
                    result.deliveryAmount = extractNumber(cleanedLine);
                }
            }

            // Cafe (daily summary style)
            if (section === 'cafe') {
                if (/แก้ว\s*=/.test(cleanedLine)) {
                    result.cafeCups = extractNumber(cleanedLine);
                }
                if (/บาท\s*=/.test(cleanedLine)) {
                    result.cafeAmount = extractNumber(cleanedLine);
                }
            }
        }

        // If store code was found from emoji line but not from รหัสร้าน
        if (!result.storeCode) {
            var ec = replaceEmojiDigits(text);
            var ecm = ec.match(/(\d{4,6})/);
            if (ecm) result.storeCode = ecm[1];
        }

        return result;
    }

    function convertDate(dd, mm, yy) {
        var d = parseInt(dd, 10);
        var m = parseInt(mm, 10);
        var y = parseInt(yy, 10);

        // Convert Buddhist Era (พ.ศ.) to CE
        if (y < 100) {
            y = y + 1957; // YY + 2500 - 543 = YY + 1957
        } else if (y > 2500) {
            y = y - 543;
        }
        // else assume CE already

        return { year: y, month: m, day: d };
    }

    function extractNumber(str) {
        // Remove everything except digits, dots, commas, minus
        var cleaned = stripEmojis(str);
        // Find the number after = sign
        var afterEq = cleaned.split('=');
        var numStr = afterEq.length > 1 ? afterEq[afterEq.length - 1] : cleaned;

        // Remove commas and trim
        numStr = numStr.replace(/,/g, '').trim();

        // Extract first number pattern
        var match = numStr.match(/-?\d+\.?\d*/);
        if (match) {
            return parseFloat(match[0]);
        }
        return null;
    }

    function parseWalletLine(rawLine, allLines, lineIndex) {
        var combined = stripEmojis(rawLine).trim();

        // Try to extract amount/pct pattern
        // Patterns: "= 9,498.00/43.35%", "= 34069.00/49.17%", "9,498.00 / 43.35%"
        var match = combined.match(/(\d[\d,]*\.?\d*)\s*\/\s*(\d+\.?\d*)\s*%?/);
        if (match) {
            return {
                amount: parseFloat(match[1].replace(/,/g, '')),
                pct: parseFloat(match[2])
            };
        }

        // Value might be on the next line
        if (allLines && lineIndex + 1 < allLines.length) {
            var nextLine = stripEmojis(allLines[lineIndex + 1]).trim();
            match = nextLine.match(/=?\s*(\d[\d,]*\.?\d*)\s*\/\s*(\d+\.?\d*)\s*%?/);
            if (match) {
                return {
                    amount: parseFloat(match[1].replace(/,/g, '')),
                    pct: parseFloat(match[2])
                };
            }
        }

        return null;
    }

    function parseCafeDeliveryLine(cleanLine, rawLine, type) {
        // Pattern: amount/count or count/amount separated by /
        var combined = stripEmojis(rawLine).trim();
        // Remove label
        combined = combined.replace(/.*?=\s*/, '');
        if (!combined) {
            // Try after "Delivery" or "cafe"
            combined = stripEmojis(rawLine).replace(/.*(?:Delivery|cafe)\s*/i, '').trim();
            // Remove leading =
            combined = combined.replace(/^=\s*/, '');
        }

        var match = combined.match(/(\d[\d,]*\.?\d*)\s*\/\s*(\d[\d,]*\.?\d*)/);
        if (match) {
            var v1 = parseFloat(match[1].replace(/,/g, ''));
            var v2 = parseFloat(match[2].replace(/,/g, ''));

            // Determine which is amount and which is count
            // The larger number is the amount (baht), smaller is count (cups/bills)
            if (v1 >= v2) {
                return { amount: v1, count: v2 };
            } else {
                return { amount: v2, count: v1 };
            }
        }

        return null;
    }


    // ============================================================
    //  SECTION 5: ROUTER / NAVIGATION
    // ============================================================

    var currentPage = 'dashboard';

    function initRouter() {
        var navItems = qsa('.nav-item');
        navItems.forEach(function (item) {
            item.addEventListener('click', function (e) {
                e.preventDefault();
                var page = this.getAttribute('data-page');
                if (page) navigateTo(page);
            });
        });

        // Default page
        navigateTo('dashboard');
    }

    function navigateTo(page) {
        currentPage = page;

        // Update nav active state
        qsa('.nav-item').forEach(function (item) {
            if (item.getAttribute('data-page') === page) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        // Show/hide pages
        var pages = ['dashboard', 'entry', 'daily', 'reports', 'settings'];
        pages.forEach(function (p) {
            var pageEl = el('page-' + p);
            if (pageEl) {
                if (p === page) {
                    pageEl.classList.add('active');
                } else {
                    pageEl.classList.remove('active');
                }
            }
        });

        // Close mobile sidebar
        var sidebar = el('sidebar');
        if (sidebar) sidebar.classList.remove('open');

        // Initialize page
        switch (page) {
            case 'dashboard': initDashboard(); break;
            case 'entry': initEntry(); break;
            case 'daily': initDaily(); break;
            case 'reports': initReports(); break;
            case 'settings': initSettings(); break;
        }
    }


    // ============================================================
    //  SECTION 6: MONTH/YEAR SELECTORS
    // ============================================================

    function populateMonthSelect(selectId, selectedMonth) {
        var sel = el(selectId);
        if (!sel) return;
        var months = [
            'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
            'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
        ];
        sel.innerHTML = '';
        months.forEach(function (name, idx) {
            var opt = document.createElement('option');
            opt.value = pad(idx + 1);
            opt.textContent = name;
            sel.appendChild(opt);
        });
        if (selectedMonth) sel.value = selectedMonth;
    }

    function populateYearSelect(selectId, selectedYear) {
        var sel = el(selectId);
        if (!sel) return;
        sel.innerHTML = '';

        // Show years that have data, plus current year
        var now = new Date();
        var currentYear = now.getFullYear();
        var years = new Set();
        years.add(currentYear);

        var data = getStore();
        Object.keys(data.stores).forEach(function (code) {
            var sd = data.stores[code].data;
            if (sd) {
                Object.keys(sd).forEach(function (y) { years.add(parseInt(y)); });
            }
        });

        var sorted = Array.from(years).sort(function (a, b) { return b - a; });
        sorted.forEach(function (y) {
            var opt = document.createElement('option');
            opt.value = y;
            opt.textContent = y + ' (' + (y + 543) + ' พ.ศ.)';
            sel.appendChild(opt);
        });
        if (selectedYear) sel.value = selectedYear;
    }

    function getCurrentMonthYear() {
        var now = new Date();
        return {
            month: pad(now.getMonth() + 1),
            year: now.getFullYear()
        };
    }


    // ============================================================
    //  SECTION 7: DASHBOARD
    // ============================================================

    function initDashboard() {
        var my = getCurrentMonthYear();
        populateMonthSelect('dashboard-month-select', my.month);
        populateYearSelect('dashboard-year-select', my.year);

        var mSel = el('dashboard-month-select');
        var ySel = el('dashboard-year-select');
        if (mSel) mSel.onchange = updateDashboard;
        if (ySel) ySel.onchange = updateDashboard;

        updateDashboard();
    }

    function updateDashboard() {
        var mSel = el('dashboard-month-select');
        var ySel = el('dashboard-year-select');
        if (!mSel || !ySel) return;

        var month = mSel.value;
        var year = ySel.value;
        var storeCode = getDefaultStoreCode();

        if (!storeCode) {
            showDashboardEmpty();
            return;
        }

        var monthData = getMonthData(storeCode, year, month);
        var days = Object.keys(monthData).sort();

        if (days.length === 0) {
            showDashboardEmpty();
            return;
        }

        // Aggregate stats
        var totalSales = 0, totalCustomers = 0, totalWallet = 0, totalWalletBase = 0;
        var totalCafe = 0, totalDelivery = 0;
        var totalCafeCups = 0, totalDeliveryBills = 0;
        var dailySales = [];
        var morningSales = [];
        var afternoonSales = [];
        var nightSales = [];
        var walletPcts = [];
        var dayLabels = [];

        var maxSales = { day: '', val: -Infinity };
        var minSales = { day: '', val: Infinity };

        var maxCustomers = { day: '', val: -Infinity };
        var minCustomers = { day: '', val: Infinity };

        var maxCafe = { day: '', val: -Infinity, cups: 0 };
        var minCafe = { day: '', val: Infinity, cups: 0 };

        var maxDelivery = { day: '', val: -Infinity, bills: 0 };
        var minDelivery = { day: null, val: Infinity, bills: 0 };
        
        var totalSalesNoCards = 0;

        days.forEach(function (day) {
            var dd = monthData[day];
            var daySale = 0;
            var daySaleNoCards = 0;
            var dayCustomers = 0;
            var dayCafeAmt = 0;
            var dayCafeCups = 0;
            var dayDeliveryAmt = 0;
            var dayDeliveryBills = 0;

            // Prefer daily summary, fallback to shift totals
            if (dd.daily) {
                daySale = dd.daily.total || dd.daily.sales || 0;
                daySaleNoCards = dd.daily.sales || 0;
                dayCustomers = dd.daily.customers || 0;
                if (dd.daily.walletPct != null) walletPcts.push(dd.daily.walletPct);
                if (dd.daily.walletAmount != null) {
                    totalWallet += dd.daily.walletAmount;
                    totalWalletBase += daySale;
                }
                dayCafeAmt = dd.daily.cafeAmount || 0;
                dayCafeCups = dd.daily.cafeCups || 0;
                dayDeliveryAmt = dd.daily.deliveryAmount || 0;
                dayDeliveryBills = dd.daily.deliveryBills || 0;
            } else {
                if (dd.morning) {
                    daySale += dd.morning.total || dd.morning.sales || 0;
                    daySaleNoCards += dd.morning.sales || 0;
                    dayCustomers += dd.morning.customers || 0;
                    dayDeliveryAmt += dd.morning.deliveryAmount || 0;
                    dayDeliveryBills += dd.morning.deliveryBills || 0;
                    if (dd.morning.walletAmount) {
                        totalWallet += dd.morning.walletAmount;
                    }
                }
                if (dd.afternoon) {
                    daySale += dd.afternoon.total || dd.afternoon.sales || 0;
                    daySaleNoCards += dd.afternoon.sales || 0;
                    dayCustomers += dd.afternoon.customers || 0;
                    dayDeliveryAmt += dd.afternoon.deliveryAmount || 0;
                    dayDeliveryBills += dd.afternoon.deliveryBills || 0;
                    if (dd.afternoon.walletAmount) {
                        totalWallet += dd.afternoon.walletAmount;
                    }
                }
                totalWalletBase += daySale;
                var wp = totalWalletBase > 0 ? (totalWallet / totalWalletBase * 100) : 0;
                // Per-day wallet
                var dayWalletAmt = (dd.morning ? dd.morning.walletAmount || 0 : 0) + (dd.afternoon ? dd.afternoon.walletAmount || 0 : 0);
                var dayWp = daySale > 0 ? (dayWalletAmt / daySale * 100) : 0;
                walletPcts.push(dayWp);

                var cafe = getDayCafe(dd);
                dayCafeAmt = cafe.amount;
                dayCafeCups = cafe.cups;
            }

            totalSales += daySale;
            totalSalesNoCards += daySaleNoCards;
            totalCustomers += dayCustomers;
            totalCafe += dayCafeAmt;
            totalCafeCups += dayCafeCups;
            totalDelivery += dayDeliveryAmt;
            totalDeliveryBills += dayDeliveryBills;

            dayLabels.push(parseInt(day));
            dailySales.push(daySale);
            morningSales.push(dd.morning ? (dd.morning.total || dd.morning.sales || 0) : 0);
            afternoonSales.push(dd.afternoon ? (dd.afternoon.total || dd.afternoon.sales || 0) : 0);
            var night = calculateNightShift(dd);
            nightSales.push(night ? (night.total || night.sales || 0) : 0);

            if (daySale > maxSales.val) { maxSales = { day: day, val: daySale }; }
            if (daySale < minSales.val) { minSales = { day: day, val: daySale }; }

            if (dayCustomers > maxCustomers.val) { maxCustomers = { day: day, val: dayCustomers }; }
            if (dayCustomers < minCustomers.val) { minCustomers = { day: day, val: dayCustomers }; }

            if (dayCafeAmt > maxCafe.val) { maxCafe = { day: day, val: dayCafeAmt, cups: dayCafeCups }; }
            if (dayCafeAmt < minCafe.val) { minCafe = { day: day, val: dayCafeAmt, cups: dayCafeCups }; }

            if (dayDeliveryAmt > maxDelivery.val) { maxDelivery = { day: day, val: dayDeliveryAmt, bills: dayDeliveryBills }; }
            if (dayDeliveryAmt < minDelivery.val) { minDelivery = { day: day, val: dayDeliveryAmt, bills: dayDeliveryBills }; }
        });

        var avgPerHead = totalCustomers > 0 ? totalSales / totalCustomers : 0;
        var avgWalletPct = walletPcts.length > 0 ? walletPcts.reduce(function (a, b) { return a + b; }, 0) / walletPcts.length : 0;
        var avgDailySales = days.length > 0 ? totalSales / days.length : 0;
        var avgDailyCustomers = days.length > 0 ? totalCustomers / days.length : 0;
        var avgDailyCafe = days.length > 0 ? totalCafe / days.length : 0;
        var avgDailyCafeCups = days.length > 0 ? totalCafeCups / days.length : 0;
        var avgDailyDelivery = days.length > 0 ? totalDelivery / days.length : 0;
        var avgDailyDeliveryBills = days.length > 0 ? totalDeliveryBills / days.length : 0;

        // Update stat cards
        setText('stat-total-sales', formatMoney(totalSales));
        setText('stat-total-customers', totalCustomers.toLocaleString('th-TH'));
        setText('stat-avg-per-head', formatMoney(avgPerHead));
        setText('stat-wallet-pct', formatPct(avgWalletPct));
        setText('stat-total-cafe', formatMoney(totalCafe));
        setText('stat-total-delivery', formatMoney(totalDelivery));

        // Top / Low / Avg
        setText('top-sales-day', maxSales.day
            ? 'วันที่ ' + parseInt(maxSales.day) + ' — ' + formatMoney(maxSales.val) + ' บาท'
            : '-');
        setText('low-sales-day', minSales.day
            ? 'วันที่ ' + parseInt(minSales.day) + ' — ' + formatMoney(minSales.val) + ' บาท'
            : '-');
        setText('avg-daily-sales', formatMoney(avgDailySales) + ' บาท');

        setText('top-customers-day', maxCustomers.day
            ? 'วันที่ ' + parseInt(maxCustomers.day) + ' — ' + maxCustomers.val.toLocaleString('th-TH') + ' คน'
            : '-');
        setText('low-customers-day', minCustomers.day
            ? 'วันที่ ' + parseInt(minCustomers.day) + ' — ' + minCustomers.val.toLocaleString('th-TH') + ' คน'
            : '-');
        setText('avg-customers-day', avgDailyCustomers.toFixed(1) + ' คน');

        setText('top-cafe-day', maxCafe.day
            ? 'วันที่ ' + parseInt(maxCafe.day) + ' — ' + formatMoney(maxCafe.val) + ' บาท (' + maxCafe.cups + ' แก้ว)'
            : '-');
        setText('low-cafe-day', minCafe.day
            ? 'วันที่ ' + parseInt(minCafe.day) + ' — ' + formatMoney(minCafe.val) + ' บาท (' + minCafe.cups + ' แก้ว)'
            : '-');
        setText('avg-cafe-day', formatMoney(avgDailyCafe) + ' บาท (' + avgDailyCafeCups.toFixed(1) + ' แก้ว)');

        setText('top-delivery-day', maxDelivery.day
            ? 'วันที่ ' + parseInt(maxDelivery.day) + ' — ' + formatMoney(maxDelivery.val) + ' บาท (' + maxDelivery.bills + ' บิล)'
            : '-');
        setText('low-delivery-day', minDelivery.day
            ? 'วันที่ ' + parseInt(minDelivery.day) + ' — ' + formatMoney(minDelivery.val) + ' บาท (' + minDelivery.bills + ' บิล)'
            : '-');
        setText('avg-delivery-day', formatMoney(avgDailyDelivery) + ' บาท (' + avgDailyDeliveryBills.toFixed(1) + ' บิล)');
        
        setText('calc-delivery-15', formatMoney(totalDeliveryBills * 15) + ' บาท');
        setText('calc-delivery-8', formatMoney(totalDeliveryBills * 8) + ' บาท');
        setText('calc-delivery-bills', totalDeliveryBills.toLocaleString('th-TH') + ' บิล');

        // Charts
        createSalesTrendChart(dayLabels, dailySales);
        createShiftComparisonChart(dayLabels, morningSales, afternoonSales, nightSales);
        createCategoryBreakdownChart(totalWallet, totalCafe, totalDelivery, totalSales);
        createWalletTrendChart(dayLabels, walletPcts);
        
        var daysInMonth = getDaysInMonth(year, month);
        var daysWithData = days.length;
        
        createSalesKPIChart('chart-sales-total-kpi', totalSales, 'total', daysInMonth, daysWithData);
        createSalesKPIChart('chart-sales-nocards-kpi', totalSalesNoCards, 'sales', daysInMonth, daysWithData);
    }

    function showDashboardEmpty() {
        setText('stat-total-sales', '-');
        setText('stat-total-customers', '-');
        setText('stat-avg-per-head', '-');
        setText('stat-wallet-pct', '-');
        setText('stat-total-cafe', '-');
        setText('stat-total-delivery', '-');
        setText('top-sales-day', 'ไม่มีข้อมูล');
        setText('low-sales-day', 'ไม่มีข้อมูล');
        setText('avg-daily-sales', 'ไม่มีข้อมูล');
        setText('top-customers-day', 'ไม่มีข้อมูล');
        setText('low-customers-day', 'ไม่มีข้อมูล');
        setText('avg-customers-day', 'ไม่มีข้อมูล');
        setText('top-cafe-day', 'ไม่มีข้อมูล');
        setText('low-cafe-day', 'ไม่มีข้อมูล');
        setText('avg-cafe-day', 'ไม่มีข้อมูล');
        setText('top-delivery-day', 'ไม่มีข้อมูล');
        setText('low-delivery-day', 'ไม่มีข้อมูล');
        setText('avg-delivery-day', 'ไม่มีข้อมูล');

        // Destroy any existing charts
        destroyChart('salesTrend');
        destroyChart('shiftComparison');
        destroyChart('categoryBreakdown');
        destroyChart('walletTrend');
        destroyChart('chart-sales-total-kpi');
        destroyChart('chart-sales-nocards-kpi');
    }

    // ============================================================
    //  SECTION 8: CHART CREATION (Chart.js)
    // ============================================================

    // Configure Chart.js for dark theme
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.borderColor = 'rgba(255,255,255,0.06)';
    Chart.defaults.font.family = "'Inter', 'Noto Sans Thai', sans-serif";

    function destroyChart(name) {
        if (chartInstances[name]) {
            chartInstances[name].destroy();
            chartInstances[name] = null;
        }
    }
    
    function getDaysInMonth(year, month) {
        if (month === 'all') return 365; // simple approximation for 'all'
        return new Date(year, parseInt(month), 0).getDate();
    }

    function createSalesKPIChart(canvasId, totalSales, targetType, daysInMonth, daysWithData) {
        destroyChart(canvasId);
        var canvas = el(canvasId);
        if (!canvas) return;
        var ctx = canvas.getContext('2d');
        
        // Find current selected year/month from UI if possible, else fallback
        var yearEl = el('dashboard-year-select') || el('report-year-select');
        var monthEl = el('dashboard-month-select') || el('report-month-select');
        var year = yearEl ? yearEl.value : '2026';
        var month = monthEl ? monthEl.value : '06';

        var settings = getSettings();
        var targetKey = year + '-' + month + '-' + targetType;
        var targets = settings.targets || {};
        var target = targets[targetKey] !== undefined ? targets[targetKey] : 0;
        
        var dailyActual = daysWithData > 0 ? totalSales / daysWithData : 0;
        
        // The visual ring compares Daily Actual vs Target
        var pct = target > 0 ? (dailyActual / target) * 100 : 0;
        var remaining = target - dailyActual;
        if (remaining < 0) remaining = 0;

        chartInstances[canvasId] = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['ยอดเฉลี่ย/วัน', 'เป้าที่ขาด'],
                datasets: [{
                    data: [dailyActual, remaining],
                    backgroundColor: [targetType === 'total' ? COLORS.teal : COLORS.orange, 'rgba(255,255,255,0.05)'],
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                circumference: 180,
                rotation: -90,
                cutout: '75%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) {
                                return ' ' + ctx.label + ': ' + formatMoney(ctx.parsed) + ' ฿';
                            }
                        }
                    }
                }
            },
            plugins: [{
                id: 'textCenter',
                beforeDraw: function (chart) {
                    var width = chart.width, height = chart.height, ctx = chart.ctx;
                    ctx.restore();
                    
                    var fontSize = (height / 100).toFixed(2);
                    ctx.font = "bold " + (fontSize * 0.9) + "em Inter";
                    ctx.textBaseline = "middle";
                    ctx.fillStyle = "#fff";
                    var text = pct.toFixed(2) + "%",
                        textX = Math.round((width - ctx.measureText(text).width) / 2),
                        textY = height - (height * 0.35);
                    ctx.fillText(text, textX, textY);

                    ctx.font = (fontSize * 0.35) + "em 'Noto Sans Thai'";
                    ctx.fillStyle = "#94a3b8";
                    
                    var subText = "เป้าต่อเดือน: " + formatMoney(target) + " ฿",
                        subTextX = Math.round((width - ctx.measureText(subText).width) / 2),
                        subTextY = height - (height * 0.18);
                    ctx.fillText(subText, subTextX, subTextY);
                    
                    ctx.fillStyle = "#38bdf8"; // subtle highlight color for average
                    var avgText = "ยอดเฉลี่ย: " + formatMoney(dailyActual) + " ฿/วัน",
                        avgTextX = Math.round((width - ctx.measureText(avgText).width) / 2),
                        avgTextY = height - (height * 0.05);
                    ctx.fillText(avgText, avgTextX, avgTextY);
                    
                    ctx.save();
                }
            }]
        });
    }

    function createSalesTrendChart(labels, data) {
        destroyChart('salesTrend');
        var canvas = el('chart-sales-trend');
        if (!canvas) return;
        var ctx = canvas.getContext('2d');

        var gradient = ctx.createLinearGradient(0, 0, 0, 300);
        gradient.addColorStop(0, 'rgba(0,150,94,0.4)');
        gradient.addColorStop(1, 'rgba(0,150,94,0.02)');

        chartInstances.salesTrend = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'ยอดขายรวม (บาท)',
                    data: data,
                    borderColor: COLORS.green,
                    backgroundColor: gradient,
                    fill: true,
                    tension: 0.3,
                    pointRadius: 4,
                    pointBackgroundColor: COLORS.green,
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) { return formatMoney(ctx.parsed.y) + ' บาท'; }
                        }
                    }
                },
                scales: {
                    x: {
                        title: { display: true, text: 'วันที่' },
                        grid: { display: false }
                    },
                    y: {
                        title: { display: true, text: 'บาท' },
                        ticks: {
                            callback: function (val) { return (val / 1000).toFixed(0) + 'K'; }
                        }
                    }
                }
            }
        });
    }

    function createShiftComparisonChart(labels, morningData, afternoonData, nightData) {
        destroyChart('shiftComparison');
        var canvas = el('chart-shift-comparison');
        if (!canvas) return;
        var ctx = canvas.getContext('2d');

        chartInstances.shiftComparison = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'ผลัดเช้า',
                        data: morningData,
                        backgroundColor: COLORS.orange,
                        borderRadius: 4,
                        barPercentage: 0.8,
                        categoryPercentage: 0.7
                    },
                    {
                        label: 'ผลัดบ่าย',
                        data: afternoonData,
                        backgroundColor: COLORS.teal,
                        borderRadius: 4,
                        barPercentage: 0.8,
                        categoryPercentage: 0.7
                    },
                    {
                        label: 'ผลัดดึก',
                        data: nightData,
                        backgroundColor: COLORS.purple,
                        borderRadius: 4,
                        barPercentage: 0.8,
                        categoryPercentage: 0.7
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function (ctx) { return ctx.dataset.label + ': ' + formatMoney(ctx.parsed.y) + ' บาท'; }
                        }
                    }
                },
                scales: {
                    x: {
                        title: { display: true, text: 'วันที่' },
                        grid: { display: false }
                    },
                    y: {
                        title: { display: true, text: 'บาท' },
                        ticks: {
                            callback: function (val) { return (val / 1000).toFixed(0) + 'K'; }
                        }
                    }
                }
            }
        });
    }

    function createCategoryBreakdownChart(wallet, cafe, delivery, totalSales) {
        destroyChart('categoryBreakdown');
        var canvas = el('chart-category-breakdown');
        if (!canvas) return;
        var ctx = canvas.getContext('2d');

        var other = Math.max(0, totalSales - wallet - cafe - delivery);

        chartInstances.categoryBreakdown = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Wallet', 'Cafe', 'Delivery', 'อื่นๆ'],
                datasets: [{
                    data: [wallet, cafe, delivery, other],
                    backgroundColor: [COLORS.green, COLORS.orange, COLORS.teal, COLORS.red],
                    borderWidth: 2,
                    borderColor: '#111827'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { padding: 16, usePointStyle: true }
                    },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) {
                                var total = ctx.dataset.data.reduce(function (a, b) { return a + b; }, 0);
                                var pct = total > 0 ? (ctx.parsed / total * 100).toFixed(1) : 0;
                                return ctx.label + ': ' + formatMoney(ctx.parsed) + ' (' + pct + '%)';
                            }
                        }
                    }
                }
            }
        });
    }

    function createWalletTrendChart(labels, pcts) {
        destroyChart('walletTrend');
        var canvas = el('chart-wallet-trend');
        if (!canvas) return;
        var ctx = canvas.getContext('2d');

        var settings = getSettings();
        var target = settings.walletTarget || 20;

        chartInstances.walletTrend = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Wallet %',
                        data: pcts,
                        borderColor: COLORS.teal,
                        backgroundColor: COLORS.tealLight,
                        fill: true,
                        tension: 0.3,
                        pointRadius: 4,
                        pointBackgroundColor: COLORS.teal,
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2
                    },
                    {
                        label: 'เป้าหมาย ' + target + '%',
                        data: labels.map(function () { return target; }),
                        borderColor: COLORS.red,
                        borderDash: [6, 4],
                        borderWidth: 2,
                        pointRadius: 0,
                        fill: false
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function (ctx) { return ctx.dataset.label + ': ' + formatPct(ctx.parsed.y); }
                        }
                    }
                },
                scales: {
                    x: {
                        title: { display: true, text: 'วันที่' },
                        grid: { display: false }
                    },
                    y: {
                        title: { display: true, text: '%' },
                        suggestedMin: 0,
                        suggestedMax: 100
                    }
                }
            }
        });
    }


    // ============================================================
    //  SECTION 9: DATA ENTRY
    // ============================================================

    function initEntry() {
        var btnParse = el('btn-parse');
        var btnClear = el('btn-clear-input');
        var btnSave = el('btn-save-data');
        var btnSample = el('sample-data-btn');

        if (btnParse) btnParse.onclick = handleParse;
        if (btnClear) btnClear.onclick = handleClearInput;
        if (btnSave) btnSave.onclick = handleSave;
        if (btnSample) btnSample.onclick = loadSampleData;

        // Hide save button initially
        if (btnSave) hide(btnSave);
        setHTML('parse-preview', '');
        setHTML('entry-status', '');
    }

    var pendingParsedResults = [];

    function handleParse() {
        var textarea = el('data-input-textarea');
        if (!textarea) return;
        var text = textarea.value.trim();

        if (!text) {
            showEntryStatus('กรุณาวางข้อมูลก่อนกดแยกข้อมูล', 'error');
            return;
        }

        var results = parseAllMessages(text);
        pendingParsedResults = results;

        if (results.length === 0) {
            showEntryStatus('ไม่สามารถแยกข้อมูลได้ กรุณาตรวจสอบรูปแบบข้อความ', 'error');
            setHTML('parse-preview', '');
            hide(el('btn-save-data'));
            return;
        }

        renderPreview();
    }

    function renderPreview() {
        var container = el('parse-preview');
        if (!container) return;

        if (pendingParsedResults.length === 0) {
            container.innerHTML = '<div class="preview-placeholder"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="48" height="48"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/></svg><p>วางข้อความแล้วกด "วิเคราะห์ข้อมูล" เพื่อดูตัวอย่าง</p></div>';
            hide(el('btn-save-data'));
            return;
        }

        var html = '<div class="preview-container">';
        html += '<h3 style="margin-bottom:12px; color: var(--text-primary);">📋 ตรวจสอบข้อมูลที่แยกได้ (' + pendingParsedResults.length + ' รายการ)</h3>';

        pendingParsedResults.forEach(function (r, idx) {
            var typeColor = getTypeColor(r._type);
            var dateVal = '';
            if (r.date) {
                dateVal = r.date.year + '-' + pad(r.date.month) + '-' + pad(r.date.day);
            }

            html += '<div class="preview-item" id="preview-item-' + idx + '" style="border-left: 5px solid ' + typeColor + '; padding: 16px; margin-bottom: 16px; background: rgba(255,255,255,0.02); border-radius: 8px; border-top: 1px solid var(--border-color); border-right: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color); position: relative;">';

            // Card Header
            html += '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 8px;">';

            // Left: Type select & date picker
            html += '<div style="display: flex; align-items: center; gap: 8px;">';
            html += '<select class="filter-select preview-type-select" data-idx="' + idx + '" style="padding: 6px 28px 6px 12px; font-size: 13px;">';
            html += '<option value="morning"' + (r._type === 'morning' ? ' selected' : '') + '>🌅 ผลัดเช้า</option>';
            html += '<option value="afternoon"' + (r._type === 'afternoon' ? ' selected' : '') + '>🌇 ผลัดบ่าย</option>';
            html += '<option value="night"' + (r._type === 'night' ? ' selected' : '') + '>🌌 ผลัดดึก</option>';
            html += '<option value="daily"' + (r._type === 'daily' ? ' selected' : '') + '>📊 สรุปรายวัน</option>';
            html += '</select>';

            html += '<input type="date" class="filter-select preview-date-input" data-idx="' + idx + '" value="' + dateVal + '" style="padding: 6px 12px; font-size: 13px; background-image: none; cursor: text;">';
            html += '</div>';

            // Right: Delete button
            html += '<button class="btn btn-delete-preview" data-idx="' + idx + '" style="padding: 6px 12px; font-size: 12px; border-radius: 6px; display: flex; align-items: center; gap: 4px; background: rgba(227, 24, 55, 0.15); color: #E31837; border: 1px solid rgba(227, 24, 55, 0.3); cursor: pointer;">';
            html += '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>';
            html += 'ลบ';
            html += '</button>';

            html += '</div>';

            // Fields Grid
            html += '<div class="preview-grid">';
            
            if (r.storeCode) html += buildPreviewField('รหัสร้าน', r.storeCode);
            if (r.storeName) html += buildPreviewField('ชื่อร้าน', r.storeName);
            if (r.sales != null) html += buildPreviewField('ยอดขายสินค้า', formatMoney(r.sales));
            if (r.card != null) html += buildPreviewField('บัตร', formatMoney(r.card));
            if (r.total != null) html += buildPreviewField('ยอดขายรวม', formatMoney(r.total));
            if (r.customers != null) html += buildPreviewField('จำนวนลูกค้า', r.customers.toLocaleString('th-TH') + ' คน');
            if (r.perHead != null) html += buildPreviewField('ยอดซื้อต่อหัว', formatMoney(r.perHead));

            if (r.walletAmount != null) html += buildPreviewField('True Wallet', formatMoney(r.walletAmount) + ' (' + formatPct(r.walletPct) + ')');
            if (r.cafeAmount != null) html += buildPreviewField('All Cafe', formatMoney(r.cafeAmount) + ' (' + (r.cafeCups || 0) + ' แก้ว)');
            if (r.deliveryAmount != null) html += buildPreviewField('Delivery', formatMoney(r.deliveryAmount) + ' (' + (r.deliveryBills || 0) + ' บิล)');

            if (r.deductionDailyCost != null || r.deductionDailySales != null) {
                html += buildPreviewField('ตัดจ่ายรายวัน', 'ทุน: ' + formatMoney(r.deductionDailyCost || 0) + ' / ขาย: ' + formatMoney(r.deductionDailySales || 0));
            }
            if (r.deductionAccumCost != null || r.deductionAccumSales != null) {
                html += buildPreviewField('ตัดจ่ายสะสม', 'ทุน: ' + formatMoney(r.deductionAccumCost || 0) + ' / ขาย: ' + formatMoney(r.deductionAccumSales || 0));
            }
            if (r.simTrue != null) html += buildPreviewField('ยอดขายซิมทรู', r.simTrue + ' ซิม');
            if (r.gotAmount != null) html += buildPreviewField('GOT', formatMoney(r.gotAmount) + ' (' + (r.gotBills || 0) + ' บิล)');

            html += '</div>'; // End preview-grid
            html += '</div>'; // End preview-item
        });

        html += '</div>';
        container.innerHTML = html;

        show(el('btn-save-data'));

        // Event listeners for select changes
        container.querySelectorAll('.preview-type-select').forEach(function (select) {
            select.addEventListener('change', function () {
                var idx = parseInt(this.getAttribute('data-idx'), 10);
                var newType = this.value;
                pendingParsedResults[idx]._type = newType;

                // Update card border left color
                var card = el('preview-item-' + idx);
                if (card) {
                    card.style.borderLeftColor = getTypeColor(newType);
                }
            });
        });

        // Event listeners for date changes
        container.querySelectorAll('.preview-date-input').forEach(function (input) {
            input.addEventListener('change', function () {
                var idx = parseInt(this.getAttribute('data-idx'), 10);
                var val = this.value; // YYYY-MM-DD
                if (val) {
                    var parts = val.split('-');
                    if (parts.length === 3) {
                        pendingParsedResults[idx].date = {
                            year: parseInt(parts[0], 10),
                            month: parseInt(parts[1], 10),
                            day: parseInt(parts[2], 10)
                        };
                    }
                }
            });
        });

        // Event listeners for card delete
        container.querySelectorAll('.btn-delete-preview').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var idx = parseInt(this.getAttribute('data-idx'), 10);
                if (confirm('คุณต้องการลบรายการนี้ออกจากตัวอย่างนำเข้าใช่หรือไม่?')) {
                    pendingParsedResults.splice(idx, 1);
                    renderPreview();
                }
            });
        });
    }

    function buildPreviewField(label, value) {
        return '<div class="preview-field"><span class="preview-field-label">' + label + '</span><span class="preview-field-value">' + value + '</span></div>';
    }

    function handleSave() {
        if (pendingParsedResults.length === 0) {
            showEntryStatus('ไม่มีข้อมูลที่จะบันทึก', 'error');
            return;
        }

        var savedCount = 0;
        pendingParsedResults.forEach(function (r) {
            if (!r.date) return;

            var storeCode = r.storeCode || getDefaultStoreCode() || 'unknown';
            var storeName = r.storeName || '';
            var y = String(r.date.year);
            var m = pad(r.date.month);
            var d = pad(r.date.day);

            var shiftType = r._type; // 'morning', 'afternoon', 'daily'

            // Build the data object without internal fields
            var saveObj = Object.assign({}, r);
            delete saveObj._type;
            delete saveObj.date;
            delete saveObj.storeCode;
            delete saveObj.storeName;

            saveDayData(storeCode, storeName, y, m, d, shiftType, saveObj);
            savedCount++;
        });

        showEntryStatus('✅ บันทึกสำเร็จ ' + savedCount + ' รายการ', 'success');
        pendingParsedResults = [];
        hide(el('btn-save-data'));

        // Clear after short delay
        setTimeout(function () {
            var textarea = el('data-input-textarea');
            if (textarea) textarea.value = '';
            setHTML('parse-preview', '');
        }, 1500);
    }

    function handleClearInput() {
        var textarea = el('data-input-textarea');
        if (textarea) textarea.value = '';
        setHTML('parse-preview', '');
        setHTML('entry-status', '');
        hide(el('btn-save-data'));
        pendingParsedResults = [];
    }

    function loadSampleData() {
        var sample = '🌤🌞 ยอดขายผลัดเช้า🌞🌤\n' +
            'วันที่ (02/06/69)\n' +
            'รหัสร้าน 18138\n' +
            'ยอดขาย = 21,907.90\n' +
            'บัตร = 200\n' +
            'รวม = 22,107.92\n' +
            'ลูกค้า = 205\n' +
            'ต่อหัว = 106.97\n' +
            '🌝☀️🌞☀️🌞☀️☀️🌝\n' +
            'Wallet = 9,498.00/43.35%\n' +
            'All cafe = 1,870.37/50\n' +
            'Delivery = 6,967.50/36\n' +
            '\n' +
            '🌤🌞 ยอดขายผลัดบ่าย🌞🌤\n' +
            'วันที่ (02/06/69)\n' +
            'รหัสร้าน 18138\n' +
            'ยอดขาย = 36,684.21\n' +
            'บัตร = 0\n' +
            'รวม = 36,684.21\n' +
            'ลูกค้า = 256\n' +
            'ต่อหัว = 152.66\n' +
            '🌝☀️🌞☀️🌞☀️☀️🌝\n' +
            'Wallet = 18,187.25 / 49.58%\n' +
            'All cafe = 59/2673.37\n' +
            'Delivery =7,922.25/38\n' +
            '\n' +
            '🪷ตารางรายผลัดสิ้นวัน🪷\n' +
            '1️⃣8️⃣1️⃣3️⃣8️⃣ บ้านกลาง2/5จุด2\n' +
            '   🌵วันที่ 02/06/69🌵\n' +
            '🌈ขายสินค้า =69284.89\n' +
            '🌈บัตร= 200.00\n' +
            '🌈รวม = 69484.89\n' +
            '🌈ลูกค้า =578\n' +
            '🌈ต่อหัว = 120.22\n' +
            '✨✨✨✨✨✨✨✨✨✨✨✨\n' +
            'True Wallet( เป้า 20%)\n' +
            '= 34069.00/49.17%\n' +
            '✨✨✨✨✨✨✨✨✨✨✨✨🌩️ตัดจ่ายรายวัน🌩️\n' +
            '⚡️ทุน = \n' +
            '⚡️ขาย= \n' +
            '🌩️ตัดจ่ายสะสม🌩️\n' +
            '⚡️ทุน = 169.24\n' +
            '⚡️ขาย = 264\n' +
            '✨✨✨✨✨✨✨✨✨✨\n' +
            '📱ยอดขายซิมทรู(เป้า3ซิมวัน) = 0\n' +
            '✨✨✨✨✨✨✨✨✨✨✨\n' +
            '📱GOT (เป้า 2000บ./วัน)\n' +
            'บิล = 0\n' +
            'บาท = 0\n' +
            '🛵 Delivery\n' +
            'บิล = 80\n' +
            'บาท = 15137.25\n' +
            '☕ All cafe ☕\n' +
            'แก้ว = 60\n' +
            'บาท = 2706.37\n' +
            '✨✨✨✨✨✨✨✨✨✨✨';

        var textarea = el('data-input-textarea');
        if (textarea) textarea.value = sample;
        showEntryStatus('โหลดข้อมูลตัวอย่างแล้ว — กดปุ่ม "แยกข้อมูล" เพื่อดูตัวอย่าง', 'info');
    }

    function showEntryStatus(msg, type) {
        var statusEl = el('entry-status');
        if (!statusEl) return;

        var colors = {
            success: '#00965E',
            error: '#E31837',
            info: '#00B4D8'
        };

        statusEl.innerHTML = '<div style="padding:10px 16px;border-radius:8px;background:' +
            (colors[type] || colors.info) + '15;color:' + (colors[type] || colors.info) +
            ';border:1px solid ' + (colors[type] || colors.info) + '30;margin-top:12px;">' +
            msg + '</div>';
    }

    function getTypeLabel(type) {
        switch (type) {
            case 'morning': return '🌅 ผลัดเช้า';
            case 'afternoon': return '🌇 ผลัดบ่าย';
            case 'night': return '🌌 ผลัดดึก';
            case 'daily': return '📊 สรุปรายวัน';
            default: return '📄 ข้อมูล';
        }
    }

    function getTypeColor(type) {
        switch (type) {
            case 'morning': return COLORS.orange;
            case 'afternoon': return COLORS.teal;
            case 'night': return COLORS.purple;
            case 'daily': return COLORS.green;
            default: return '#999';
        }
    }


    // ============================================================
    //  SECTION 10: DAILY VIEW
    // ============================================================

    function initDaily() {
        var my = getCurrentMonthYear();
        populateMonthSelect('daily-month-select', my.month);
        populateYearSelect('daily-year-select', my.year);

        var mSel = el('daily-month-select');
        var ySel = el('daily-year-select');
        if (mSel) mSel.onchange = updateDailyView;
        if (ySel) ySel.onchange = updateDailyView;

        // Modal close
        var modalClose = el('modal-close');
        var modalOverlay = el('modal-overlay');
        if (modalClose) modalClose.onclick = closeModal;
        if (modalOverlay) modalOverlay.onclick = closeModal;

        updateDailyView();
    }

    function updateDailyView() {
        var mSel = el('daily-month-select');
        var ySel = el('daily-year-select');
        if (!mSel || !ySel) return;

        var month = mSel.value;
        var year = ySel.value;
        
        var months = [
            'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
            'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
        ];
        var monthName = months[parseInt(month) - 1] || '';
        var yearBE = parseInt(year) + 543;
        var titleEl = el('daily-page-title');
        if (titleEl) {
            titleEl.textContent = 'ข้อมูลรายวันประจำเดือน' + (monthName ? ' ' + monthName : '') + ' ' + yearBE;
        }

        var storeCode = getDefaultStoreCode();

        var tbody = el('daily-table-body');
        if (!tbody) return;

        if (!storeCode) {
            tbody.innerHTML = '<tr><td colspan="11" style="text-align:center;padding:32px;color:#999;">ไม่มีข้อมูล — กรุณาเพิ่มข้อมูลที่หน้า "บันทึกข้อมูล"</td></tr>';
            return;
        }

        var monthData = getMonthData(storeCode, year, month);
        var days = Object.keys(monthData).sort();

        if (days.length === 0) {
            tbody.innerHTML = '<tr><td colspan="11" style="text-align:center;padding:32px;color:#999;">ไม่มีข้อมูลเดือนนี้</td></tr>';
            return;
        }

        var settings = getSettings();
        var walletTarget = settings.walletTarget || 20;

        var html = '';
        days.forEach(function (day) {
            var dd = monthData[day];

            var mSales = dd.morning ? (dd.morning.total || dd.morning.sales || 0) : 0;
            var aSales = dd.afternoon ? (dd.afternoon.total || dd.afternoon.sales || 0) : 0;

            var totalSales, customers, perHead, walletPct, cafeAmt, deliveryAmt, cafeCups, deliveryBills;

            if (dd.daily) {
                totalSales = dd.daily.total || dd.daily.sales || 0;
                customers = dd.daily.customers || 0;
                perHead = dd.daily.perHead || 0;
                walletPct = dd.daily.walletPct;
                cafeAmt = dd.daily.cafeAmount || 0;
                cafeCups = dd.daily.cafeCups || 0;
                deliveryAmt = dd.daily.deliveryAmount || 0;
                deliveryBills = dd.daily.deliveryBills || 0;
            } else {
                totalSales = mSales + aSales;
                customers = (dd.morning ? dd.morning.customers || 0 : 0) + (dd.afternoon ? dd.afternoon.customers || 0 : 0);
                perHead = customers > 0 ? totalSales / customers : 0;
                var walletAmt = (dd.morning ? dd.morning.walletAmount || 0 : 0) + (dd.afternoon ? dd.afternoon.walletAmount || 0 : 0);
                walletPct = totalSales > 0 ? walletAmt / totalSales * 100 : null;
                var cafe = getDayCafe(dd);
                cafeAmt = cafe.amount;
                cafeCups = cafe.cups;
                deliveryAmt = (dd.morning ? dd.morning.deliveryAmount || 0 : 0) + (dd.afternoon ? dd.afternoon.deliveryAmount || 0 : 0);
                deliveryBills = (dd.morning ? dd.morning.deliveryBills || 0 : 0) + (dd.afternoon ? dd.afternoon.deliveryBills || 0 : 0);
            }

            var walletClass = '';
            if (walletPct != null) {
                walletClass = walletPct >= walletTarget ? 'color:#00965E;font-weight:bold;' : 'color:#E31837;font-weight:bold;';
            }

            var night = calculateNightShift(dd);
            var nSales = night ? (night.total || night.sales || 0) : null;

            html += '<tr style="cursor:pointer;" data-day="' + day + '" data-year="' + year + '" data-month="' + month + '">';
            
            var displayDate = pad(day) + '/' + month + '/' + (parseInt(year) + 543) % 100;
            html += '<td>' + displayDate + '</td>';
            
            html += '<td style="text-align:right;">' + formatMoney(mSales) + '</td>';
            html += '<td style="text-align:right;">' + formatMoney(aSales) + '</td>';
            html += '<td style="text-align:right;">' + (nSales != null ? formatMoney(nSales) : '-') + '</td>';
            html += '<td style="text-align:right;font-weight:bold;">' + formatMoney(totalSales) + '</td>';
            html += '<td style="text-align:right;">' + customers.toLocaleString('th-TH') + '</td>';
            html += '<td style="text-align:right;">' + formatMoney(perHead) + '</td>';
            html += '<td style="text-align:right;' + walletClass + '">' + (walletPct != null ? formatPct(walletPct) : '-') + '</td>';
            
            var cafeStr = formatMoney(cafeAmt);
            if (cafeCups != null) {
                cafeStr += ' (' + cafeCups + ' แก้ว)';
            }
            html += '<td style="text-align:right;">' + cafeStr + '</td>';
            
            var deliveryStr = formatMoney(deliveryAmt);
            if (deliveryBills != null) {
                deliveryStr += ' (' + deliveryBills + ' บิล)';
            }
            html += '<td style="text-align:right;">' + deliveryStr + '</td>';
            
            html += '<td style="text-align:center;"><button class="btn-delete-day" data-delete-day="' + day + '">ลบ</button></td>';
            html += '</tr>';
        });

        tbody.innerHTML = html;

        // Add click handlers to rows
        tbody.querySelectorAll('tr[data-day]').forEach(function (row) {
            row.addEventListener('click', function () {
                var dy = this.getAttribute('data-day');
                var yr = this.getAttribute('data-year');
                var mn = this.getAttribute('data-month');
                showDayDetailModal(storeCode, yr, mn, dy);
            });
        });

        // Add click handlers to delete buttons
        tbody.querySelectorAll('.btn-delete-day').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation(); // Prevent opening modal
                var dy = this.getAttribute('data-delete-day');
                handleDeleteDay(storeCode, year, month, dy);
            });
        });
    }

    function handleDeleteDay(storeCode, year, month, day) {
        var dateStr = formatDateTH(year, month, day);
        if (confirm('⚠️ คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลวันที่ ' + dateStr + '?')) {
            var data = getStore();
            if (data.stores[storeCode] && data.stores[storeCode].data[year] && data.stores[storeCode].data[year][month]) {
                delete data.stores[storeCode].data[year][month][day];

                // Clean empty months/years
                if (Object.keys(data.stores[storeCode].data[year][month]).length === 0) {
                    delete data.stores[storeCode].data[year][month];
                }
                if (Object.keys(data.stores[storeCode].data[year]).length === 0) {
                    delete data.stores[storeCode].data[year];
                }

                saveStore(data);
                updateDailyView();
                updateSidebarStoreInfo();
            }
        }
    }

    function showDayDetailModal(storeCode, year, month, day) {
        var monthData = getMonthData(storeCode, year, month);
        var dd = monthData[day];
        if (!dd) return;

        var dateStr = formatDateTH(year, month, day);
        var html = '<h2 style="margin-bottom:16px;">📅 รายละเอียดวันที่ ' + dateStr + '</h2>';

        // Morning shift
        if (dd.morning) {
            html += buildShiftDetailHTML('🌅 ผลัดเช้า', dd.morning, COLORS.orange);
        }

        // Afternoon shift
        if (dd.afternoon) {
            var afternoonActual = Object.assign({}, dd.afternoon);
            if (dd.morning) {
                afternoonActual.cafeAmount = (dd.afternoon.cafeAmount || 0) - (dd.morning.cafeAmount || 0);
                afternoonActual.cafeCups = (dd.afternoon.cafeCups || 0) - (dd.morning.cafeCups || 0);
            }
            html += buildShiftDetailHTML('🌇 ผลัดบ่าย', afternoonActual, COLORS.teal, dd.afternoon);
        }

        // Calculate and show Night shift if daily summary is present or manual night data exists
        var night = calculateNightShift(dd);
        if (night) {
            var shiftTitle = dd.night ? '🌃 ผลัดดึก' : '🌃 ผลัดดึก (คำนวณ)';
            html += buildShiftDetailHTML(shiftTitle, night, COLORS.purple);
        }

        // Daily summary
        if (dd.daily) {
            html += '<div style="background:rgba(0,150,94,0.08);border-radius:8px;padding:16px;margin-bottom:12px;border-left:4px solid ' + COLORS.green + ';">';
            html += '<h3 style="color:' + COLORS.green + ';margin-bottom:12px;">📊 สรุปรายวัน</h3>';
            html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;">';
            html += buildFieldHTML('ยอดขาย', formatMoney(dd.daily.sales));
            html += buildFieldHTML('บัตร', formatMoney(dd.daily.card));
            html += buildFieldHTML('รวม', formatMoney(dd.daily.total));
            html += buildFieldHTML('ลูกค้า', dd.daily.customers);
            html += buildFieldHTML('ต่อหัว', formatMoney(dd.daily.perHead));
            html += buildFieldHTML('Wallet', formatMoney(dd.daily.walletAmount) + ' (' + formatPct(dd.daily.walletPct) + ')');
            html += '</div>';

            html += '<hr style="margin:12px 0;border-color:#e2e8f0;">';
            html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;">';
            html += buildFieldHTML('ตัดจ่ายรายวัน — ทุน', formatMoney(dd.daily.deductionDailyCost));
            html += buildFieldHTML('ตัดจ่ายรายวัน — ขาย', formatMoney(dd.daily.deductionDailySales));
            html += buildFieldHTML('ตัดจ่ายสะสม — ทุน', formatMoney(dd.daily.deductionAccumCost));
            html += buildFieldHTML('ตัดจ่ายสะสม — ขาย', formatMoney(dd.daily.deductionAccumSales));
            html += buildFieldHTML('ซิมทรู', dd.daily.simTrue);
            html += buildFieldHTML('GOT บิล', dd.daily.gotBills);
            html += buildFieldHTML('GOT บาท', formatMoney(dd.daily.gotAmount));
            html += buildFieldHTML('Delivery บิล', dd.daily.deliveryBills);
            html += buildFieldHTML('Delivery บาท', formatMoney(dd.daily.deliveryAmount));
            html += buildFieldHTML('Delivery (15฿)', formatMoney((dd.daily.deliveryBills || 0) * 15));
            html += buildFieldHTML('Delivery (8฿)', formatMoney((dd.daily.deliveryBills || 0) * 8));
            html += buildFieldHTML('Cafe แก้ว', dd.daily.cafeCups);
            html += buildFieldHTML('Cafe บาท', formatMoney(dd.daily.cafeAmount));
            html += '</div></div>';
        }

        setHTML('modal-content', html);

        var overlay = el('modal-overlay');
        if (overlay) overlay.classList.add('active');
        // Stop click from closing immediately
        var modalBox = el('daily-detail-modal');
        if (modalBox) {
            modalBox.addEventListener('click', function(e) { e.stopPropagation(); });
        }
    }

    function buildShiftDetailHTML(title, data, color, rawData) {
        var html = '<div style="background:rgba(255,255,255,0.03);border-radius:8px;padding:16px;margin-bottom:12px;border-left:4px solid ' + color + ';border:1px solid rgba(255,255,255,0.08);">';
        html += '<h3 style="color:' + color + ';margin-bottom:12px;">' + title + '</h3>';
        html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;">';
        html += buildFieldHTML('ยอดขาย', formatMoney(data.sales));
        html += buildFieldHTML('บัตร', formatMoney(data.card));
        html += buildFieldHTML('รวม', formatMoney(data.total));
        html += buildFieldHTML('ลูกค้า', data.customers);
        html += buildFieldHTML('ต่อหัว', formatMoney(data.perHead));
        html += buildFieldHTML('Wallet', formatMoney(data.walletAmount) + ' (' + formatPct(data.walletPct) + ')');

        var cafeText = formatMoney(data.cafeAmount) + ' (' + (data.cafeCups || 0) + ' แก้ว)';
        if (rawData && rawData.cafeAmount != null && rawData.cafeAmount !== data.cafeAmount) {
            cafeText += '<div style="font-size:0.8em;color:var(--text-muted,#94a3b8);margin-top:2px;">(สะสม: ' + formatMoney(rawData.cafeAmount) + ' / ' + (rawData.cafeCups || 0) + ' แก้ว)</div>';
        }
        html += buildFieldHTML('Cafe', cafeText);

        var delText = formatMoney(data.deliveryAmount) + ' (' + (data.deliveryBills || 0) + ' บิล)';
        if (data.deliveryBills > 0) {
            delText += '<div style="font-size:0.8em;color:var(--text-muted,#94a3b8);margin-top:2px;">(15฿: ' + formatMoney(data.deliveryBills * 15) + ' | 8฿: ' + formatMoney(data.deliveryBills * 8) + ')</div>';
        }
        html += buildFieldHTML('Delivery', delText);
        html += '</div></div>';
        return html;
    }

    function buildFieldHTML(label, value) {
        return '<div><span style="color:var(--text-muted,#94a3b8);font-size:0.85em;">' + label + '</span><br><strong>' + (value != null ? value : '-') + '</strong></div>';
    }

    function closeModal() {
        var overlay = el('modal-overlay');
        if (overlay) overlay.classList.remove('active');
    }


    // ============================================================
    //  SECTION 11: REPORTS
    // ============================================================

    function initReports() {
        var my = getCurrentMonthYear();
        populateMonthSelect('report-month-select', my.month);
        populateYearSelect('report-year-select', my.year);

        var mSel = el('report-month-select');
        var ySel = el('report-year-select');
        if (mSel) mSel.onchange = updateReports;
        if (ySel) ySel.onchange = updateReports;

        var btnCsv = el('btn-export-csv');
        if (btnCsv) btnCsv.onclick = exportCSV;

        updateReports();
    }

    function updateReports() {
        var mSel = el('report-month-select');
        var ySel = el('report-year-select');
        if (!mSel || !ySel) return;

        var month = mSel.value;
        var year = ySel.value;
        var storeCode = getDefaultStoreCode();
        var reportEl = el('report-content');
        if (!reportEl) return;

        if (!storeCode) {
            reportEl.innerHTML = '<div style="text-align:center;padding:48px;color:#999;">ไม่มีข้อมูล</div>';
            return;
        }

        var monthData = getMonthData(storeCode, year, month);
        var days = Object.keys(monthData).sort();

        if (days.length === 0) {
            reportEl.innerHTML = '<div style="text-align:center;padding:48px;color:#999;">ไม่มีข้อมูลเดือนนี้</div>';
            return;
        }

        var settings = getSettings();
        var walletTarget = settings.walletTarget || 20;
        var simTarget = settings.simTarget || 3;
        var gotTarget = settings.gotTarget || 2000;

        // Aggregate
        var totals = {
            sales: 0, card: 0, total: 0, customers: 0,
            walletAmount: 0, cafeCups: 0, cafeAmount: 0,
            deliveryBills: 0, deliveryAmount: 0,
            simTrue: 0, gotBills: 0, gotAmount: 0,
            deductionAccumCost: 0, deductionAccumSales: 0,
            walletPcts: [],
            dayCount: days.length
        };

        days.forEach(function (day) {
            var dd = monthData[day];
            var src = dd.daily || {};

            // Fallback to shift totals if no daily
            if (!dd.daily) {
                var m = dd.morning || {};
                var a = dd.afternoon || {};
                var cafe = getDayCafe(dd);
                src = {
                    sales: (m.sales || 0) + (a.sales || 0),
                    card: (m.card || 0) + (a.card || 0),
                    total: (m.total || m.sales || 0) + (a.total || a.sales || 0),
                    customers: (m.customers || 0) + (a.customers || 0),
                    walletAmount: (m.walletAmount || 0) + (a.walletAmount || 0),
                    cafeAmount: cafe.amount,
                    cafeCups: cafe.cups,
                    deliveryAmount: (m.deliveryAmount || 0) + (a.deliveryAmount || 0),
                    deliveryBills: (m.deliveryBills || 0) + (a.deliveryBills || 0)
                };
            }

            totals.sales += src.sales || 0;
            totals.card += src.card || 0;
            totals.total += src.total || 0;
            totals.customers += src.customers || 0;
            totals.walletAmount += src.walletAmount || 0;
            totals.cafeAmount += src.cafeAmount || 0;
            totals.cafeCups += src.cafeCups || 0;
            totals.deliveryAmount += src.deliveryAmount || 0;
            totals.deliveryBills += src.deliveryBills || 0;
            totals.simTrue += src.simTrue || 0;
            totals.gotBills += src.gotBills || 0;
            totals.gotAmount += src.gotAmount || 0;

            if (dd.daily && dd.daily.walletPct != null) {
                totals.walletPcts.push(dd.daily.walletPct);
            }
            if (dd.daily && dd.daily.deductionAccumCost != null) {
                totals.deductionAccumCost = dd.daily.deductionAccumCost; // take latest
            }
            if (dd.daily && dd.daily.deductionAccumSales != null) {
                totals.deductionAccumSales = dd.daily.deductionAccumSales;
            }
        });

        var avgWallet = totals.walletPcts.length > 0
            ? totals.walletPcts.reduce(function (a, b) { return a + b; }, 0) / totals.walletPcts.length
            : (totals.total > 0 ? totals.walletAmount / totals.total * 100 : 0);

        var months = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
            'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
        var monthName = months[parseInt(month) - 1] || month;
        var storeInfo = getStoreData(storeCode);
        var storeName = storeInfo ? storeInfo.name : storeCode;

        var html = '';

        // Header
        html += '<div style="background:linear-gradient(135deg,' + COLORS.green + ',' + COLORS.teal + ');color:white;padding:24px;border-radius:12px;margin-bottom:24px;">';
        html += '<h2 style="margin:0 0 4px 0;">📊 รายงานสรุปประจำเดือน</h2>';
        html += '<div style="font-size:1.2em;">' + monthName + ' ' + year + ' (' + (parseInt(year) + 543) + ' พ.ศ.) — ร้าน ' + storeName + ' (' + storeCode + ')</div>';
        html += '<div style="margin-top:4px;opacity:0.8;">จำนวนวันที่มีข้อมูล: ' + days.length + ' วัน</div>';
        html += '</div>';

        // Sales KPI Chart Container
        html += '<h3 style="margin-bottom:12px;">🏆 KPI ยอดขายตามเป้า</h3>';
        html += '<div style="background:rgba(255,255,255,0.03);border-radius:12px;padding:20px;margin-bottom:24px;border:1px solid rgba(255,255,255,0.08);">';
        html += '<div style="display:grid; grid-template-columns: 1fr 1fr; gap: 16px;">';
        
        html += '<div style="text-align:center;">';
        html += '<h4 style="margin-bottom:8px;font-size:14px;color:var(--text-secondary);">รวมบัตรโทรศัพท์</h4>';
        html += '<div style="position:relative; height:180px; width:100%; margin:0 auto;">';
        html += '<canvas id="chart-report-total-kpi"></canvas>';
        html += '</div></div>';
        
        html += '<div style="text-align:center;">';
        html += '<h4 style="margin-bottom:8px;font-size:14px;color:var(--text-secondary);">ไม่รวมบัตรโทรศัพท์</h4>';
        html += '<div style="position:relative; height:180px; width:100%; margin:0 auto;">';
        html += '<canvas id="chart-report-nocards-kpi"></canvas>';
        html += '</div></div>';
        
        html += '</div></div>';

        // KPI Section
        html += '<h3 style="margin-bottom:12px;">🎯 KPI ตัวชี้วัด</h3>';
        html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin-bottom:24px;">';

        // Wallet
        html += buildKPICard('💳 True Wallet', avgWallet, walletTarget, '%',
            formatMoney(totals.walletAmount) + ' บาท',
            avgWallet >= walletTarget);

        // Cafe
        var avgCafeCupsDay = totals.cafeCups / days.length;
        html += buildKPICardSimple('☕ All Cafe',
            formatMoney(totals.cafeAmount) + ' บาท',
            totals.cafeCups + ' แก้ว (' + avgCafeCupsDay.toFixed(1) + ' แก้ว/วัน)',
            COLORS.orange);

        // Delivery
        var delDetails = totals.deliveryBills + ' บิล';
        if (totals.deliveryBills > 0) {
            delDetails += '<br><small style="color:var(--text-secondary);">เรท 15฿: ' + formatMoney(totals.deliveryBills * 15) + ' บ. | เรท 8฿: ' + formatMoney(totals.deliveryBills * 8) + ' บ.</small>';
        }
        html += buildKPICardSimple('🛵 Delivery',
            formatMoney(totals.deliveryAmount) + ' บาท',
            delDetails,
            COLORS.teal);

        // SIM
        var avgSimDay = totals.simTrue / days.length;
        html += buildKPICard('📱 ซิมทรู', avgSimDay, simTarget, ' ซิม/วัน',
            'รวม ' + totals.simTrue + ' ซิม',
            avgSimDay >= simTarget);

        // GOT
        var avgGotDay = totals.gotAmount / days.length;
        html += buildKPICard('📱 GOT', avgGotDay, gotTarget, ' บ./วัน',
            formatMoney(totals.gotAmount) + ' บาท (' + totals.gotBills + ' บิล)',
            avgGotDay >= gotTarget);

        // Deduction
        html += buildKPICardSimple('💰 ตัดจ่ายสะสม',
            'ทุน: ' + formatMoney(totals.deductionAccumCost) + ' บาท',
            'ขาย: ' + formatMoney(totals.deductionAccumSales),
            COLORS.red);

        html += '</div>';

        // Target vs Actual with progress bars
        html += '<h3 style="margin-bottom:12px;">📈 เป้าหมาย vs ผลจริง</h3>';
        html += '<div style="background:rgba(255,255,255,0.03);border-radius:12px;padding:20px;margin-bottom:24px;border:1px solid rgba(255,255,255,0.08);">';

        html += buildProgressBar('Wallet %', avgWallet, walletTarget, COLORS.green);
        html += buildProgressBar('ซิมทรู (ต่อวัน)', avgSimDay, simTarget, COLORS.orange);
        html += buildProgressBar('GOT (บ./วัน)', avgGotDay, gotTarget, COLORS.teal);

        html += '</div>';

        // P&L Summary Table
        html += '<h3 style="margin-bottom:12px;">📋 สรุปยอดขาย</h3>';
        html += '<table style="width:100%;border-collapse:collapse;margin-bottom:24px;">';
        html += '<thead><tr style="background:rgba(0,0,0,0.2);"><th style="padding:10px;text-align:left;border-bottom:2px solid rgba(255,255,255,0.1);color:var(--text-secondary,#94a3b8);">รายการ</th><th style="padding:10px;text-align:right;border-bottom:2px solid rgba(255,255,255,0.1);color:var(--text-secondary,#94a3b8);">จำนวน</th></tr></thead>';
        html += '<tbody>';
        html += reportRow('ยอดขายสินค้า', formatMoney(totals.sales) + ' บาท');
        html += reportRow('บัตร', formatMoney(totals.card) + ' บาท');
        html += reportRow('ยอดขายรวม', formatMoney(totals.total) + ' บาท', true);
        html += reportRow('จำนวนลูกค้า', totals.customers.toLocaleString('th-TH') + ' คน');
        html += reportRow('ยอดต่อหัว', formatMoney(totals.customers > 0 ? totals.total / totals.customers : 0) + ' บาท');
        html += reportRow('ยอดขายเฉลี่ย/วัน', formatMoney(totals.total / days.length) + ' บาท');
        html += '</tbody></table>';

        reportEl.innerHTML = html;
        
        // Render KPI chart after DOM is updated
        var daysInMonth = getDaysInMonth(year, month);
        var daysWithData = days.length;
        createSalesKPIChart('chart-report-total-kpi', totals.total, 'total', daysInMonth, daysWithData);
        createSalesKPIChart('chart-report-nocards-kpi', totals.sales, 'sales', daysInMonth, daysWithData);
    }

    function reportRow(label, value, bold) {
        var style = bold ? 'font-weight:bold;background:rgba(0,150,94,0.08);' : '';
        return '<tr><td style="padding:8px 10px;border-bottom:1px solid rgba(255,255,255,0.06);' + style + '">' + label +
            '</td><td style="padding:8px 10px;text-align:right;border-bottom:1px solid rgba(255,255,255,0.06);' + style + '">' + value + '</td></tr>';
    }

    function buildKPICard(title, actual, target, unit, subtitle, isGood) {
        var color = isGood ? COLORS.green : COLORS.red;
        var icon = isGood ? '✅' : '⚠️';
        return '<div style="background:rgba(255,255,255,0.03);border-radius:12px;padding:20px;border:1px solid rgba(255,255,255,0.08);">' +
            '<div style="font-size:0.9em;color:var(--text-muted,#94a3b8);margin-bottom:4px;">' + title + '</div>' +
            '<div style="font-size:1.5em;font-weight:bold;color:' + color + ';">' + icon + ' ' + (typeof actual === 'number' ? actual.toFixed(1) : actual) + unit + '</div>' +
            '<div style="font-size:0.85em;color:var(--text-muted,#64748b);margin-top:4px;">เป้า: ' + target + unit + ' | ' + subtitle + '</div>' +
            '</div>';
    }

    function buildKPICardSimple(title, mainValue, subtitle, color) {
        return '<div style="background:rgba(255,255,255,0.03);border-radius:12px;padding:20px;border:1px solid rgba(255,255,255,0.08);">' +
            '<div style="font-size:0.9em;color:var(--text-muted,#94a3b8);margin-bottom:4px;">' + title + '</div>' +
            '<div style="font-size:1.3em;font-weight:bold;color:' + color + ';">' + mainValue + '</div>' +
            '<div style="font-size:0.85em;color:var(--text-muted,#64748b);margin-top:4px;">' + subtitle + '</div>' +
            '</div>';
    }

    function buildProgressBar(label, actual, target, color) {
        var pct = target > 0 ? Math.min((actual / target) * 100, 150) : 0;
        var displayPct = Math.min(pct, 100);
        var isGood = actual >= target;

        return '<div style="margin-bottom:16px;">' +
            '<div style="display:flex;justify-content:space-between;margin-bottom:4px;">' +
            '<span style="font-weight:500;">' + label + '</span>' +
            '<span style="color:' + (isGood ? COLORS.green : COLORS.red) + ';font-weight:bold;">' +
            (typeof actual === 'number' ? actual.toFixed(1) : actual) + ' / ' + target +
            ' (' + pct.toFixed(0) + '%)</span>' +
            '</div>' +
            '<div style="background:rgba(255,255,255,0.1);border-radius:99px;height:12px;overflow:hidden;">' +
            '<div style="background:' + (isGood ? color : COLORS.red) + ';height:100%;width:' + displayPct + '%;border-radius:99px;transition:width 0.6s ease;"></div>' +
            '</div></div>';
    }

    function exportCSV() {
        var mSel = el('report-month-select');
        var ySel = el('report-year-select');
        if (!mSel || !ySel) return;

        var month = mSel.value;
        var year = ySel.value;
        var storeCode = getDefaultStoreCode();
        if (!storeCode) return;

        var monthData = getMonthData(storeCode, year, month);
        var days = Object.keys(monthData).sort();

        if (days.length === 0) return;

        var csvRows = [];
        // BOM for Thai encoding
        csvRows.push('\uFEFF');
        csvRows.push(['วันที่', 'ยอดขายเช้า', 'ยอดขายบ่าย', 'ยอดขายรวม', 'ลูกค้า', 'ต่อหัว',
            'Wallet บาท', 'Wallet %', 'Cafe บาท', 'Cafe แก้ว', 'Delivery บาท', 'Delivery บิล',
            'ซิมทรู', 'GOT บาท', 'GOT บิล'].join(','));

        days.forEach(function (day) {
            var dd = monthData[day];
            var dateStr = pad(parseInt(day)) + '/' + month + '/' + year;

            var mSales = dd.morning ? (dd.morning.total || dd.morning.sales || 0) : 0;
            var aSales = dd.afternoon ? (dd.afternoon.total || dd.afternoon.sales || 0) : 0;
            var src = dd.daily || {};

            var totalSales = src.total || src.sales || (mSales + aSales);
            var customers = src.customers || ((dd.morning ? dd.morning.customers || 0 : 0) + (dd.afternoon ? dd.afternoon.customers || 0 : 0));
            var perHead = src.perHead || (customers > 0 ? totalSales / customers : 0);

            csvRows.push([
                dateStr,
                mSales,
                aSales,
                totalSales,
                customers,
                perHead.toFixed(2),
                src.walletAmount || '',
                src.walletPct || '',
                src.cafeAmount || '',
                src.cafeCups || '',
                src.deliveryAmount || '',
                src.deliveryBills || '',
                src.simTrue || '',
                src.gotAmount || '',
                src.gotBills || ''
            ].join(','));
        });

        var blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'report_' + storeCode + '_' + year + '_' + month + '.csv';
        a.click();
        URL.revokeObjectURL(url);
    }


    // ============================================================
    //  SECTION 12: SETTINGS
    // ============================================================

    function initSettings() {
        var settings = getSettings();
        var storeCode = getDefaultStoreCode();
        var storeInfo = storeCode ? getStoreData(storeCode) : null;

        var elCode = el('setting-store-code');
        var elName = el('setting-store-name');
        var elAppName = el('setting-app-name');
        
        var elTargetYear = el('setting-target-year');
        var elTargetMonth = el('setting-target-month');
        var elDynamicTargetTotal = el('setting-dynamic-target-total');
        var elDynamicTargetSales = el('setting-dynamic-target-sales');
        
        window._tempTargets = Object.assign({}, settings.targets || {});
        
        var elWallet = el('setting-wallet-target');
        var elSim = el('setting-sim-target');
        var elGot = el('setting-got-target');

        if (elCode) elCode.value = storeCode || '';
        if (elName) elName.value = (storeInfo ? storeInfo.name : '') || '';
        if (elAppName) elAppName.value = localStorage.getItem('srp_app_name') || 'SRP หจก.สิริพรชัย';
        
        function updateDynamicTargetInput() {
            if (!elTargetYear || !elTargetMonth) return;
            var keyBase = elTargetYear.value + '-' + elTargetMonth.value;
            if (elDynamicTargetTotal) {
                elDynamicTargetTotal.value = window._tempTargets[keyBase + '-total'] !== undefined ? window._tempTargets[keyBase + '-total'] : '';
            }
            if (elDynamicTargetSales) {
                elDynamicTargetSales.value = window._tempTargets[keyBase + '-sales'] !== undefined ? window._tempTargets[keyBase + '-sales'] : '';
            }
        }
        
        if (elTargetYear) elTargetYear.onchange = updateDynamicTargetInput;
        if (elTargetMonth) elTargetMonth.onchange = updateDynamicTargetInput;
        if (elDynamicTargetTotal) {
            elDynamicTargetTotal.oninput = function() {
                var key = elTargetYear.value + '-' + elTargetMonth.value + '-total';
                window._tempTargets[key] = parseFloat(elDynamicTargetTotal.value) || 0;
            };
        }
        if (elDynamicTargetSales) {
            elDynamicTargetSales.oninput = function() {
                var key = elTargetYear.value + '-' + elTargetMonth.value + '-sales';
                window._tempTargets[key] = parseFloat(elDynamicTargetSales.value) || 0;
            };
        }
        updateDynamicTargetInput();
        
        if (elWallet) elWallet.value = settings.walletTarget || 20;
        if (elSim) elSim.value = settings.simTarget || 3;
        if (elGot) elGot.value = settings.gotTarget || 2000;

        var btnSave = el('btn-save-settings');
        var btnExport = el('btn-export-all');
        var btnImport = el('btn-import-all');
        var btnClear = el('btn-clear-all-data');
        var fileInput = el('import-file-input');
        var logoInput = el('setting-app-logo');

        if (btnSave) btnSave.onclick = handleSaveSettings;
        if (btnExport) btnExport.onclick = handleExportAll;
        if (btnImport) btnImport.onclick = function () {
            if (fileInput) fileInput.click();
        };
        if (fileInput) fileInput.onchange = handleImportAll;
        if (btnClear) btnClear.onclick = handleClearAll;

        if (logoInput) {
            logoInput.onchange = function(e) {
                var file = e.target.files[0];
                if (!file) return;
                var reader = new FileReader();
                reader.onload = function(ev) {
                    window._tempLogoBase64 = ev.target.result;
                };
                reader.readAsDataURL(file);
            };
        }
    }

    function handleSaveSettings() {
        var code = el('setting-store-code');
        var name = el('setting-store-name');
        var appName = el('setting-app-name');
        var wallet = el('setting-wallet-target');
        var sim = el('setting-sim-target');
        var got = el('setting-got-target');
        
        var elTargetYear = el('setting-target-year');
        var elTargetMonth = el('setting-target-month');
        var elDynamicTargetTotal = el('setting-dynamic-target-total');
        var elDynamicTargetSales = el('setting-dynamic-target-sales');
        
        if (elTargetYear && elTargetMonth && window._tempTargets) {
            var keyBase = elTargetYear.value + '-' + elTargetMonth.value;
            if (elDynamicTargetTotal) {
                window._tempTargets[keyBase + '-total'] = parseFloat(elDynamicTargetTotal.value) || 0;
            }
            if (elDynamicTargetSales) {
                window._tempTargets[keyBase + '-sales'] = parseFloat(elDynamicTargetSales.value) || 0;
            }
        }

        var settings = {
            defaultStore: code ? code.value.trim() : '',
            targets: window._tempTargets || {},
            walletTarget: wallet ? parseFloat(wallet.value) || 20 : 20,
            simTarget: sim ? parseFloat(sim.value) || 3 : 3,
            gotTarget: got ? parseFloat(got.value) || 2000 : 2000
        };

        saveSettings(settings);

        if (appName && appName.value.trim()) {
            localStorage.setItem('srp_app_name', appName.value.trim());
        }
        if (window._tempLogoBase64) {
            localStorage.setItem('srp_app_logo', window._tempLogoBase64);
            window._tempLogoBase64 = null;
        }
        applyBranding();

        // Update store name if provided
        if (code && name && code.value.trim()) {
            var data = getStore();
            var sc = code.value.trim();
            if (!data.stores[sc]) {
                data.stores[sc] = { name: name.value.trim(), data: {} };
            } else {
                data.stores[sc].name = name.value.trim();
            }
            saveStore(data);
        }

        showSettingsStatus('✅ บันทึกการตั้งค่าเรียบร้อย');
    }

    function handleExportAll() {
        var data = getStore();
        var json = JSON.stringify(data, null, 2);
        var blob = new Blob([json], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'seven_eleven_backup_' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
        URL.revokeObjectURL(url);
    }

    function handleImportAll(e) {
        var file = e.target.files[0];
        if (!file) return;

        var reader = new FileReader();
        reader.onload = function (ev) {
            try {
                var data = JSON.parse(ev.target.result);
                if (data && typeof data === 'object') {
                    // Basic validation
                    if (!data.stores) data.stores = {};
                    if (!data.settings) data.settings = createDefaultStore().settings;
                    saveStore(data);
                    showSettingsStatus('✅ นำเข้าข้อมูลสำเร็จ');
                    initSettings(); // Refresh form
                } else {
                    showSettingsStatus('❌ ไฟล์ไม่ถูกต้อง');
                }
            } catch (err) {
                showSettingsStatus('❌ เกิดข้อผิดพลาดในการอ่านไฟล์: ' + err.message);
            }
        };
        reader.readAsText(file);

        // Reset file input
        e.target.value = '';
    }

    function handleClearAll() {
        if (confirm('⚠️ คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลทั้งหมด?\n\nการกระทำนี้ไม่สามารถย้อนกลับได้!')) {
            if (confirm('⚠️ ยืนยันอีกครั้ง — ลบข้อมูลทั้งหมดจริงๆ?')) {
                localStorage.removeItem(STORAGE_KEY);
                showSettingsStatus('✅ ลบข้อมูลทั้งหมดเรียบร้อย');
                initSettings();
            }
        }
    }

    function showSettingsStatus(msg) {
        // Create a temporary status element
        var container = el('btn-save-settings');
        if (!container) return;

        var existing = document.getElementById('settings-status-msg');
        if (existing) existing.remove();

        var div = document.createElement('div');
        div.id = 'settings-status-msg';
        div.style.cssText = 'padding:10px 16px;border-radius:8px;background:#00965E15;color:#00965E;margin-top:12px;';
        div.textContent = msg;
        container.parentNode.insertBefore(div, container.nextSibling);

        setTimeout(function () { div.remove(); }, 3000);
    }


    // ============================================================
    //  SECTION 13: KEYBOARD SHORTCUTS
    // ============================================================

    document.addEventListener('keydown', function (e) {
        // ESC to close modal
        if (e.key === 'Escape') {
            closeModal();
        }
    });


    // ============================================================
    //  SECTION 14: MOBILE SIDEBAR TOGGLE
    // ============================================================

    var hamburger = el('hamburger');
    if (hamburger) {
        hamburger.addEventListener('click', function () {
            var sidebar = el('sidebar');
            if (sidebar) sidebar.classList.toggle('open');
        });
    }

    // Update sidebar store info
    function updateSidebarStoreInfo() {
        var storeCode = getDefaultStoreCode();
        var infoEl = el('sidebar-store-info');
        if (!infoEl) return;
        if (storeCode) {
            var storeInfo = getStoreData(storeCode);
            infoEl.querySelector('.store-code').textContent = 'รหัส: ' + storeCode;
            infoEl.querySelector('.store-name').textContent = storeInfo ? storeInfo.name : storeCode;
        }
    }

    // ============================================================
    //  SECTION 15: INITIALIZE APPLICATION
    // ============================================================

    function initSidebarCollapse() {
        var toggleBtn = el('sidebar-toggle-btn');
        if (toggleBtn) {
            toggleBtn.onclick = function () {
                document.body.classList.toggle('sidebar-collapsed');
                // Trigger window resize so Chart.js charts redraw and adapt to the new size
                setTimeout(function () {
                    window.dispatchEvent(new Event('resize'));
                }, 250);
            };
        }
    }

    initRouter();
    updateSidebarStoreInfo();
    initSidebarCollapse();

    // Re-update sidebar after any save
    var origSaveStore = saveStore;
    saveStore = function(data) {
        origSaveStore(data);
        updateSidebarStoreInfo();
    };

    console.log('✅ 7-Eleven Analytics App — Initialized');

});
