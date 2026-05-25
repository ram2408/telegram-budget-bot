// Verified Heuristics Test Script for WhatsApp/Telegram Bot with Custom Categories

// Predefined user categories in the Transaction Sheet
const PREDEFINED_CATEGORIES = [
  "Electricity", "Food", "Fixed", "Home", "LMT-301", "Salary", "Petrol", 
  "Rent/Mortgage", "Groceries", "Dining Out", "Entertainment", "Help", 
  "Transport", "Personal Care", "General", "Shopping", "Split Clear", 
  "Credit Card", "Trips", "Donation", "Doctor"
];

// Heuristics categories keyword lookup mapping to predefined categories
const CATEGORIES = {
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

function parseTextMessage(text) {
  var rawText = text.trim();
  var lowerText = rawText.toLowerCase();
  
  // 1. Identify Transaction Type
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

  // 2. Extract Amount
  var amtRegex = /\b[0-9]+(?:\.[0-9]+)?\b/;
  var amtMatch = lowerText.match(amtRegex);
  if (!amtMatch) return null;
  
  var amount = parseFloat(amtMatch[0]);
  if (isNaN(amount) || amount <= 0) return null;
  
  // 3. Extract Description
  var cleanDesc = rawText.replace(amtMatch[0], "").trim();
  
  // Clean connecting words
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
  var category = "General"; // Default to General for expenses
  
  // --- HEURISTIC A: DIRECT MENTION CHECK ---
  var directMatchFound = false;
  
  for (var i = 0; i < PREDEFINED_CATEGORIES.length; i++) {
    var cat = PREDEFINED_CATEGORIES[i];
    var catLower = cat.toLowerCase();
    
    // Check for exact word boundaries or slight variations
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
  
  // --- HEURISTIC B: KEYWORDS MATCH LOOKUP ---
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
  
  // If Type is Income, default category to Salary (unless already mapped otherwise)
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

// TEST CASES FOR VERIFICATION
const testCases = [
  "150 Chai", // Food
  "spent 350 on petrol", // Petrol
  "1200 paid to doctor", // Doctor (direct mention)
  "2500 groceries", // Groceries
  "499 netflix subscription", // Entertainment
  "income 85000 payroll", // Salary
  "credited 5000 dividends", // Salary
  "1200 rent", // Rent/Mortgage (direct match variation)
  "spent 1500 on dining", // Dining Out (direct match variation)
  "1500 paid for electric bill", // Electricity
  "spent 450.50 on dinner with swiggy", // Dining Out
  "gave 5000 helper", // Help
  "100 paid to temple", // Donation
  "sip 5000 mutual fund", // Fixed
  "lmt 500", // LMT-301
  "500 clear splitwise", // Split Clear
  "3500 hdfc cc bill" // Credit Card
];

console.log("=== RUNNING ADVANCED CUSTOM CATEGORY PARSER TEST SUITE ===");
testCases.forEach(input => {
  const result = parseTextMessage(input);
  console.log(`\nInput: "${input}"`);
  if (result) {
    console.log(`  ➔ Amount:    ₹${result.amount.toFixed(2)}`);
    console.log(`  ➔ Desc:      "${result.description}"`);
    console.log(`  ➔ Type:      ${result.type}`);
    console.log(`  ➔ Category:  ${result.category}`);
  } else {
    console.log("  ➔ FAILED TO PARSE");
  }
});
console.log("\n==============================================");

// CALLBACK DATA SIZE VERIFICATION
console.log("\n=== RUNNING TELEGRAM CALLBACK PAYLOAD SIZE VERIFICATION ===");

function verifyCallbackData(amount, desc, category) {
  const descShort = desc.substring(0, 15);
  
  const menuPayload = `menu:${amount}:${descShort}`;
  const delPayload = `del:${amount}:${descShort}`;
  const cancelPayload = `cancel:${amount}:${descShort}`;
  const setPayload = `set:${category}:${amount}:${descShort}`;
  
  const payloads = [
    { type: "Menu Button", data: menuPayload },
    { type: "Delete Button", data: delPayload },
    { type: "Cancel Button", data: cancelPayload },
    { type: "Set Category Button", data: setPayload }
  ];
  
  let allSafe = true;
  payloads.forEach(p => {
    const size = Buffer.byteLength(p.data, 'utf8');
    const safe = size < 64;
    console.log(`  [${safe ? "🟢 SAFE" : "❌ OVER LIMIT"}] ${p.type}: "${p.data}" (${size} bytes)`);
    if (!safe) allSafe = false;
  });
  
  return allSafe;
}

// Select a few edge cases to verify
const edgeCases = [
  { amount: 150.00, desc: "Chai At Taproom Cafe", category: "Food" },
  { amount: 125000.00, desc: "A Very Long Description That Will Definitely Exceed Substring Lengths", category: "Rent/Mortgage" },
  { amount: 0.05, desc: "Vi", category: "Credit Card" }
];

let suitePassed = true;
edgeCases.forEach((ec, idx) => {
  console.log(`\nTest Case ${idx + 1}: Amount = ${ec.amount}, Desc = "${ec.desc}", Category = "${ec.category}"`);
  const success = verifyCallbackData(ec.amount, ec.desc, ec.category);
  if (!success) suitePassed = false;
});

console.log("\n==============================================");
console.log(`TELEGRAM CALLBACK SIZE VALIDATION: ${suitePassed ? "PASSED ✅" : "FAILED ❌"}`);
console.log("==============================================");

