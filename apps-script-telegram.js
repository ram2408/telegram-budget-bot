/**
 * PayFlow Sync - Interactive Telegram Budget Bot (Production Version 3)
 * 
 * Paste this script into your Google Sheet's Extensions > Apps Script editor.
 * Features:
 * 1. Inserts new rows at Row 2 (under headers) and shifts existing rows down.
 * 2. Typo-tolerant sheet matching (matches "Transactions" or "Trnsactions" automatically).
 * 3. De-duplication cache using CacheService (completely prevents duplicate retries!).
 * 4. Align with exactly 22 custom sheet categories.
 * 5. Direct Mention Check: If you mention a category directly, it uses that category!
 * 6. Returns HtmlService.createHtmlOutput("ok") to completely avoid Google's "302 Moved Temporarily" redirect!
 * 7. INTERACTIVE INLINE BUTTONS (Futuristic UI): Change categories or delete rows directly from Telegram in real-time!
 */

// Paste your Telegram Bot Token received from @BotFather here!
var BOT_TOKEN = "YOUR_TELEGRAM_BOT_TOKEN";


// Predefined user categories inside the sheet
var PREDEFINED_CATEGORIES = [
  "Electricity", "Food", "Fixed", "Home", "LMT-301", "Salary", "Petrol", 
  "Rent/Mortgage", "Groceries", "Dining Out", "Entertainment", "Help", 
  "Transport", "Personal Care", "General", "Shopping", "Split Clear", 
  "Credit Card", "Trips", "Donation", "Doctor"
];

// Custom Auto-Categorization Keyword Lookup Mapping to Predefined Categories
var CATEGORIES = {
  "Electricity": ["electricity", "power", "bescom", "electricity bill", "electric bill", "electric"],
  "Food": ["chai", "bakery", "mcdonald", "burger", "pizza", "hotel", "taproom", "breakfast", "lunch", "food"],
  "Groceries": ["groceries", "milk", "vegetables", "fruits", "supermarket", "bigbasket", "blinkit", "zepto", "instamart", "mart", "grocery"],
  "Dining Out": ["zomato", "swiggy", "restaurant", "cafe", "starbucks", "dinner", "dining", "out", "pub", "bar"],
  "Petrol": ["petrol", "fuel", "shell", "hpcl", "bpcl", "diesel"],
  "Rent/Mortgage": ["rent", "landlord", "owner", "pg", "mortgage", "housing"],
  "Salary": ["salary", "stipend", "paycheck", "wages", "bonus", "dividend"],
  "Entertainment": ["netflix", "spotify", "prime", "hotstar", "bookmyshow", "pvr", "cinema", "theatre", "gaming", "steam", "movie", "ent"],
  "Help": ["maid", "cook", "driver", "cleaner", "helper", "salary maid", "salary helper"],
  "Transport": ["uber", "ola", "rapido", "irctc", "namma", "metro", "cab", "taxi", "auto", "train", "flight", "transport"],
  "Personal Care": ["salon", "haircut", "spa", "gym", "makeup", "beauty", "cosmetics", "parlor"],
  "Doctor": ["doctor", "dentist", "pharmacy", "medical", "medicine", "hospital", "clinic", "chemist"],
  "Shopping": ["amazon", "flipkart", "myntra", "zudio", "decathlon", "nykaa", "ajio", "mall", "shoppe", "retail", "clothes", "shoes", "shopping"],
  "Fixed": ["fixed", "mutual fund", "investment", "fd", "rd", "sip"],
  "Home": ["plumber", "electrician", "home repair", "furniture", "urban company", "house", "repair"],
  "LMT-301": ["lmt", "lmt-301"],
  "Split Clear": ["split", "clear", "splitwise", "settled"],
  "Credit Card": ["credit card", "card payment", "cc", "card"],
  "Trips": ["trip", "travel", "vacation", "hotel", "staycation", "holiday"],
  "Donation": ["donation", "charity", "donate", "temple", "ngo"]
};

function doPost(e) {
  try {
    var update = JSON.parse(e.postData.contents);
    
    // --- 1. HANDLE INTERACTIVE INLINE BUTTONS (CALLBACK QUERIES) ---
    if (update.callback_query) {
      return handleCallbackQuery(update.callback_query);
    }
    
    // Handle Standard Text Messages
    if (!update.message || !update.message.text) {
      return HtmlService.createHtmlOutput("ok");
    }
    
    var text = update.message.text.trim();
    var chatId = update.message.chat.id;
    var updateId = update.update_id;
    
    // --- 2. DEDUPLICATION CACHE ENGINE ---
    var cache = CacheService.getScriptCache();
    var cacheKey = "tg_up_" + updateId;
    
    if (cache.get(cacheKey) !== null) {
      Logger.log("Duplicate skipped: " + updateId);
      return HtmlService.createHtmlOutput("ok");
    }
    
    cache.put(cacheKey, "processed", 600);
    
    // Welcome Command
    if (text === "/start" || text === "/help") {
      var welcomeMsg = "👋 *Welcome to your Interactive Telegram Budget Bot!* 🤖\n\n" +
                       "I will log expenses directly to the top of your *Transactions* sheet.\n\n" +
                       "✍ *Text me in this format:*\n" +
                       "• `150 Chai`\n" +
                       "• `350 Uber ride` (Auto-categorized as Transport 🚗)\n" +
                       "• `Income 50000 Salary` (Income 🟢)\n\n" +
                       "💡 *Futuristic UI:* Every receipt will include interactive buttons to *Change Category* or *Delete* the transaction directly from your chat in real-time!";
      sendTelegramMessage(chatId, welcomeMsg);
      return HtmlService.createHtmlOutput("ok");
    }
    
    var tx = parseTextMessage(text);
    if (!tx) {
      var errorMsg = "❌ *Could not parse transaction.*\n\n" +
                     "Please use the format: `[Amount] [Description]`\n" +
                     "Example: `250 Dinner`.";
      sendTelegramMessage(chatId, errorMsg);
      return HtmlService.createHtmlOutput("ok");
    }
    
    // --- 3. SHEET SELECTOR ---
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getTargetSheet(ss);
    
    // --- 4. TOP OF TABLE INSERTION ENGINE (ROW 2) ---
    sheet.insertRowBefore(2);
    
    var dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    
    // Set values at Row 2
    var rowValues = [[
      dateStr,
      tx.description,
      tx.category,
      tx.type,
      tx.amount,
      tx.amount
    ]];
    
    sheet.getRange(2, 1, 1, 6).setValues(rowValues);
    
    // Construct receipt text
    var replyText = "✅ *Recorded successfully!*\n" +
                    "━━━━━━━━━━━━━━━━━━\n" +
                    "📅 *Date:* " + dateStr + "\n" +
                    "💵 *Amount:* ₹" + tx.amount.toFixed(2) + "\n" +
                    "📝 *Desc:* " + tx.description + "\n" +
                    "🏷️ *Category:* " + tx.category + " (" + (tx.type === "Expense" ? "🔻" : "🟢") + " " + tx.type + ")\n" +
                    "━━━━━━━━━━━━━━━━━━";
                    
    // Send Receipt with Interactive Keyboard!
    var keyboard = getReceiptKeyboard(tx.amount, tx.description);
    sendTelegramMessage(chatId, replyText, keyboard);
    
    return HtmlService.createHtmlOutput("ok");
    
  } catch (error) {
    if (chatId) {
      sendTelegramMessage(chatId, "⚠️ *Error logging budget:*\n" + error.toString());
    }
    return HtmlService.createHtmlOutput("ok");
  }
}

// --- 5. INTERACTIVE BUTTON HANDLER ENGINE ---
function handleCallbackQuery(query) {
  var queryId = query.id;
  var data = query.data; // Format: "command:amount:description" or "set:cat:amount:desc"
  var chatId = query.message.chat.id;
  var messageId = query.message.message_id;
  
  var parts = data.split(":");
  var command = parts[0];
  
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = getTargetSheet(ss);
  
  if (command === "del") {
    // --- DELETE TRANSACTION COMMAND ---
    var amount = parseFloat(parts[1]);
    var desc = parts[2];
    
    var rowIndex = findRowIndex(sheet, amount, desc);
    
    if (rowIndex) {
      sheet.deleteRow(rowIndex);
      
      var deletedText = "❌ *Deleted from Sheet!*\n" +
                        "━━━━━━━━━━━━━━━━━━\n" +
                        "💵 *Amount:* ₹" + amount.toFixed(2) + "\n" +
                        "📝 *Desc:* " + desc + "\n" +
                        "━━━━━━━━━━━━━━━━━━\n" +
                        "This entry has been deleted from your Google Sheet.";
                        
      editTelegramMessage(chatId, messageId, deletedText);
      answerCallbackQuery(queryId, "Transaction deleted!");
    } else {
      answerCallbackQuery(queryId, "❌ Error: Transaction row not found!");
    }
    
  } else if (command === "menu") {
    // --- SHOW CATEGORY CHANGE KEYBOARD MENU ---
    var amount = parseFloat(parts[1]);
    var desc = parts[2];
    
    var promptText = "🏷️ *Select a new category for '" + desc + "' (₹" + amount.toFixed(2) + "):*";
    var keyboard = getCategoryKeyboard(amount, desc);
    
    editTelegramMessage(chatId, messageId, promptText, keyboard);
    answerCallbackQuery(queryId, "Select a Category");
    
  } else if (command === "set") {
    // --- SAVE NEW CATEGORY COMMAND ---
    var newCat = parts[1];
    var amount = parseFloat(parts[2]);
    var desc = parts[3];
    
    var rowIndex = findRowIndex(sheet, amount, desc);
    
    if (rowIndex) {
      // Update Category cell in Column C (Column 3)
      sheet.getRange(rowIndex, 3).setValue(newCat);
      
      var dateVal = sheet.getRange(rowIndex, 1).getValue();
      var dateStr = dateVal instanceof Date ? Utilities.formatDate(dateVal, Session.getScriptTimeZone(), "yyyy-MM-dd") : String(dateVal);
      var typeVal = sheet.getRange(rowIndex, 4).getValue();
      
      var updatedText = "✅ *Recorded successfully!*\n" +
                        "━━━━━━━━━━━━━━━━━━\n" +
                        "📅 *Date:* " + dateStr + "\n" +
                        "💵 *Amount:* ₹" + amount.toFixed(2) + "\n" +
                        "📝 *Desc:* " + desc + "\n" +
                        "🏷️ *Category:* " + newCat + " (" + (typeVal === "Expense" ? "🔻" : "🟢") + " " + typeVal + ")\n" +
                        "━━━━━━━━━━━━━━━━━━";
                        
      // Back to receipt, but with only the Delete button to keep it clean!
      var keyboard = getDeleteOnlyKeyboard(amount, desc);
      editTelegramMessage(chatId, messageId, updatedText, keyboard);
      answerCallbackQuery(queryId, "Category updated to " + newCat + "!");
    } else {
      answerCallbackQuery(queryId, "❌ Error: Row not found!");
    }
    
  } else if (command === "cancel") {
    // --- CANCEL & RETURN TO MAIN RECEIPT ---
    var amount = parseFloat(parts[1]);
    var desc = parts[2];
    
    var rowIndex = findRowIndex(sheet, amount, desc);
    
    if (rowIndex) {
      var dateVal = sheet.getRange(rowIndex, 1).getValue();
      var dateStr = dateVal instanceof Date ? Utilities.formatDate(dateVal, Session.getScriptTimeZone(), "yyyy-MM-dd") : String(dateVal);
      var catVal = sheet.getRange(rowIndex, 3).getValue();
      var typeVal = sheet.getRange(rowIndex, 4).getValue();
      
      var receiptText = "✅ *Recorded successfully!*\n" +
                        "━━━━━━━━━━━━━━━━━━\n" +
                        "📅 *Date:* " + dateStr + "\n" +
                        "💵 *Amount:* ₹" + amount.toFixed(2) + "\n" +
                        "📝 *Desc:* " + desc + "\n" +
                        "🏷️ *Category:* " + catVal + " (" + (typeVal === "Expense" ? "🔻" : "🟢") + " " + typeVal + ")\n" +
                        "━━━━━━━━━━━━━━━━━━";
                        
      var keyboard = getReceiptKeyboard(amount, desc);
      editTelegramMessage(chatId, messageId, receiptText, keyboard);
      answerCallbackQuery(queryId, "Returned to receipt");
    } else {
      answerCallbackQuery(queryId, "❌ Error: Row not found!");
    }
  }
  
  return HtmlService.createHtmlOutput("ok");
}

// --- 6. SHEET SCANNER & HELPER FUNCTIONS ---

// Case-insensitive, typo-tolerant Transactions sheet loader
function getTargetSheet(ss) {
  var sheet = ss.getSheetByName("Transactions");
  if (!sheet) {
    var sheets = ss.getSheets();
    for (var i = 0; i < sheets.length; i++) {
      var name = sheets[i].getName().toLowerCase();
      if (name.indexOf("transact") !== -1 || name.indexOf("trnsact") !== -1) {
        sheet = sheets[i];
        break;
      }
    }
  }
  if (!sheet) {
    sheet = ss.insertSheet("Transactions");
    sheet.appendRow(["Date", "Description", "Category", "Type", "Amount", "Amount (Clean)"]);
  }
  return sheet;
}

// Scans from Row 2 down to find the correct row index matching Amount and Desc
function findRowIndex(sheet, amount, desc) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  
  var data = sheet.getRange(2, 1, lastRow - 1, 5).getValues(); // Cols A to E
  var descLower = desc.toLowerCase().trim();
  
  for (var i = 0; i < data.length; i++) {
    var rowDesc = String(data[i][1]).toLowerCase().trim();
    var rowAmount = parseFloat(data[i][4]) || 0.0;
    
    // Substring contains match to make it robust for slightly truncated descriptions
    if (Math.abs(rowAmount - amount) < 0.01 && (rowDesc.indexOf(descLower) !== -1 || descLower.indexOf(rowDesc) !== -1)) {
      return i + 2; // Offset +2 since data starts at Row 2, 0-indexed
    }
  }
  return null;
}

// --- 7. KEYBOARD MARKUP BUILDERS ---

// Main Inline Keyboard under Receipt
function getReceiptKeyboard(amount, desc) {
  var descShort = desc.substring(0, 15); // Compress description to stay under 64-byte Telegram limit
  return {
    "inline_keyboard": [
      [
        { "text": "🏷️ Category", "callback_data": "menu:" + amount + ":" + descShort },
        { "text": "❌ Delete", "callback_data": "del:" + amount + ":" + descShort }
      ]
    ]
  };
}

// Inline Keyboard with only a Delete option
function getDeleteOnlyKeyboard(amount, desc) {
  var descShort = desc.substring(0, 15);
  return {
    "inline_keyboard": [
      [
        { "text": "❌ Delete Transaction", "callback_data": "del:" + amount + ":" + descShort }
      ]
    ]
  };
}

// Dynamic 4x3 Grid Keyboard of popular custom Categories
function getCategoryKeyboard(amount, desc) {
  var descShort = desc.substring(0, 15);
  var keyboard = [];
  
  // Custom categories list mapped into rows
  var popularCats = [
    "Electricity", "Food", "Fixed", 
    "Home", "Petrol", "Rent/Mortgage", 
    "Groceries", "Dining Out", "Entertainment", 
    "Transport", "Shopping", "General"
  ];
  
  for (var i = 0; i < popularCats.length; i += 3) {
    var row = [];
    for (var j = 0; j < 3; j++) {
      if (i + j < popularCats.length) {
        var catName = popularCats[i + j];
        row.push({
          "text": catName,
          "callback_data": "set:" + catName + ":" + amount + ":" + descShort
        });
      }
    }
    keyboard.push(row);
  }
  
  // Add Back / Cancel button
  keyboard.push([{ "text": "⬅️ Back to Receipt", "callback_data": "cancel:" + amount + ":" + descShort }]);
  
  return { "inline_keyboard": keyboard };
}

// --- 8. HEURISTIC TEXT PARSER ---
function parseTextMessage(text) {
  var rawText = text.trim();
  var lowerText = rawText.toLowerCase();
  
  var type = "Expense"; 
  var incomeKeywords = ["income", "salary", "stipend", "credited", "credit", "received", "deposit", "plus", "gain"];
  for (var i = 0; i < incomeKeywords.length; i++) {
    if (lowerText.indexOf(incomeKeywords[i]) !== -1) {
      type = "Income";
      rawText = rawText.replace(new RegExp(incomeKeywords[i], "i"), "").trim();
      lowerText = rawText.toLowerCase();
      break;
    }
  }

  var amtRegex = /\b[0-9]+(?:\.[0-9]+)?\b/;
  var amtMatch = lowerText.match(amtRegex);
  if (!amtMatch) return null;
  
  var amount = parseFloat(amtMatch[0]);
  if (isNaN(amount) || amount <= 0) return null;
  
  var cleanDesc = rawText.replace(amtMatch[0], "").trim();
  var cleanRegex = /^(?:spent|on|for|paid|to|at|rs\.?|inr|₹|spent\s+on|paid\s+to|received\s+for|received\s+from)\s+/i;
  while (cleanRegex.test(cleanDesc)) {
    cleanDesc = cleanDesc.replace(cleanRegex, "").trim();
  }
  
  if (cleanDesc.length === 0) {
    cleanDesc = (type === "Income") ? "Salary Income" : "General Expense";
  }
  
  var capitalizedDesc = cleanDesc.split(/\s+/).map(function(word) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }).join(" ");
  
  var descLower = cleanDesc.toLowerCase();
  var category = "General"; 
  
  // Direct Mention Check
  var directMatchFound = false;
  for (var i = 0; i < PREDEFINED_CATEGORIES.length; i++) {
    var cat = PREDEFINED_CATEGORIES[i];
    var catLower = cat.toLowerCase();
    
    var directRegex;
    if (catLower === "rent/mortgage") {
      directRegex = /\b(rent|mortgage)\b/i;
    } else if (catLower === "dining out") {
      directRegex = /\b(dining|dining out)\b/i;
    } else if (catLower === "credit card") {
      directRegex = /\b(cc|credit|card|credit card)\b/i;
    } else if (catLower === "split clear") {
      directRegex = /\b(split|clear|split clear)\b/i;
    } else if (catLower === "personal care") {
      directRegex = /\b(personal|personal care)\b/i;
    } else if (catLower.length <= 3) {
      directRegex = new RegExp("\\b" + catLower + "\\b", "i");
    } else {
      directRegex = new RegExp(catLower, "i");
    }
    
    if (directRegex.test(descLower)) {
      category = cat;
      directMatchFound = true;
      break;
    }
  }
  
  // Keyword Matching
  if (!directMatchFound) {
    var catKeys = Object.keys(CATEGORIES);
    for (var c = 0; c < catKeys.length; c++) {
      var catName = catKeys[c];
      var keywords = CATEGORIES[catName];
      
      var matched = false;
      for (var k = 0; k < keywords.length; k++) {
        var kw = keywords[k];
        var regex;
        if (kw.length <= 3) {
          regex = new RegExp("\\b" + kw + "\\b", "i");
        } else {
          regex = new RegExp(kw, "i");
        }
        
        if (regex.test(descLower)) {
          category = catName;
          matched = true;
          break;
        }
      }
      if (matched) break;
    }
  }
  
  if (type === "Income" && category === "General") {
    category = "Salary";
  }

  return {
    amount: amount,
    description: capitalizedDesc,
    type: type,
    category: category
  };
}

// --- 9. TELEGRAM OUTBOUND API WRAPPER METHODS ---

// Send Message
function sendTelegramMessage(chatId, text, keyboardMarkup) {
  var url = "https://api.telegram.org/bot" + BOT_TOKEN + "/sendMessage";
  var payload = {
    "chat_id": chatId,
    "text": text,
    "parse_mode": "Markdown"
  };
  
  if (keyboardMarkup) {
    payload["reply_markup"] = JSON.stringify(keyboardMarkup);
  }
  
  var options = {
    "method": "post",
    "contentType": "application/json",
    "payload": JSON.stringify(payload),
    "muteHttpExceptions": true
  };
  
  UrlFetchApp.fetch(url, options);
}

// Edit Message Text dynamically in chat
function editTelegramMessage(chatId, messageId, text, keyboardMarkup) {
  var url = "https://api.telegram.org/bot" + BOT_TOKEN + "/editMessageText";
  var payload = {
    "chat_id": chatId,
    "message_id": messageId,
    "text": text,
    "parse_mode": "Markdown"
  };
  
  if (keyboardMarkup) {
    payload["reply_markup"] = JSON.stringify(keyboardMarkup);
  }
  
  var options = {
    "method": "post",
    "contentType": "application/json",
    "payload": JSON.stringify(payload),
    "muteHttpExceptions": true
  };
  
  UrlFetchApp.fetch(url, options);
}

// Answer Telegram Callback Query (removes loader wheel on mobile app)
function answerCallbackQuery(callbackQueryId, text) {
  var url = "https://api.telegram.org/bot" + BOT_TOKEN + "/answerCallbackQuery";
  var payload = {
    "callback_query_id": callbackQueryId,
    "text": text
  };
  
  var options = {
    "method": "post",
    "contentType": "application/json",
    "payload": JSON.stringify(payload),
    "muteHttpExceptions": true
  };
  
  UrlFetchApp.fetch(url, options);
}

function doGet(e) {
  return HtmlService.createHtmlOutput("PayFlow Sync Interactive Webhook is active!");
}
