/**
 * PARI COLLECTION CRM — Google Apps Script 7-Tab Google Sheets Backend
 *
 * Setup:
 * 1. Create a Google Sheet and open Extensions -> Apps Script.
 * 2. Paste this file into Code.gs.
 * 3. In Project Settings -> Script Properties, add:
 *    - GAS_SHARED_SECRET = <your strong secret matching .env>
 * 4. Run initializePariCollectionWorkbook() once to create all 7 tabs.
 * 5. Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone).
 */

var SHEET_TABS = {
  CUSTOMERS: 'Customers',
  PURCHASES: 'Purchases',
  COUPONS: 'Coupons',
  CAMPAIGNS: 'Campaigns',
  SETTINGS: 'Settings',
  AUDIT_LOGS: 'AuditLogs',
  REWARDS: 'Rewards',
};

function initializePariCollectionWorkbook() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var definitions = [
    {
      name: SHEET_TABS.CUSTOMERS,
      headers: ['CustomerID', 'Name', 'Phone', 'City', 'Birthday', 'FavoriteCategory', 'WhatsAppOptIn', 'Segment', 'TotalSpent', 'VisitCount', 'LastVisitAt', 'CreatedAt'],
    },
    {
      name: SHEET_TABS.PURCHASES,
      headers: ['PurchaseID', 'CustomerID', 'CustomerName', 'CustomerPhone', 'Amount', 'ItemsSummary', 'CouponCode', 'DiscountApplied', 'RecordedBy', 'CreatedAt'],
    },
    {
      name: SHEET_TABS.COUPONS,
      headers: ['CouponCode', 'CustomerID', 'CustomerName', 'CustomerPhone', 'RewardID', 'RewardTitle', 'MinSpend', 'IssuedAt', 'ExpiryDate', 'Scratched', 'ScratchedAt', 'Redeemed', 'RedeemedAt', 'RedeemedBy', 'BillAmount', 'CampaignID'],
    },
    {
      name: SHEET_TABS.CAMPAIGNS,
      headers: ['CampaignID', 'Name', 'Channel', 'DefaultRewardID', 'ExpiryDays', 'Active', 'IssuedCount', 'RedeemedCount', 'CreatedAt'],
    },
    {
      name: SHEET_TABS.SETTINGS,
      headers: ['Key', 'Value'],
    },
    {
      name: SHEET_TABS.AUDIT_LOGS,
      headers: ['LogID', 'Actor', 'Action', 'Target', 'Details', 'CreatedAt'],
    },
    {
      name: SHEET_TABS.REWARDS,
      headers: ['RewardID', 'ShortLabel', 'Title', 'MinSpend', 'Weight', 'Active'],
    },
  ];

  definitions.forEach(function (def) {
    var sheet = ss.getSheetByName(def.name);
    if (!sheet) {
      sheet = ss.insertSheet(def.name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(def.headers);
      sheet.getRange(1, 1, 1, def.headers.length).setFontWeight('bold');
    }
  });

  var rewardSheet = ss.getSheetByName(SHEET_TABS.REWARDS);
  if (rewardSheet.getLastRow() <= 1) {
    var defaultRewards = [
      ['off50', '₹50 OFF', '₹50 OFF on shopping above ₹499', 499, 35, true],
      ['off100', '₹100 OFF', '₹100 OFF on shopping above ₹999', 999, 28, true],
      ['off150', '₹150 OFF', '₹150 OFF on shopping above ₹1499', 1499, 15, true],
      ['special_gift', 'Special Gift', 'Special Gift on shopping above ₹999', 999, 12, true],
      ['next_coupon', 'Next Visit Coupon', 'Next Shopping Discount Coupon', 799, 10, true],
    ];
    defaultRewards.forEach(function (row) {
      rewardSheet.appendRow(row);
    });
  }
}

function verifySecret(providedSecret) {
  var expected = PropertiesService.getScriptProperties().getProperty('GAS_SHARED_SECRET') || '';
  if (!expected || !providedSecret || expected.length !== providedSecret.length) {
    return false;
  }
  var diff = 0;
  for (var i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ providedSecret.charCodeAt(i);
  }
  return diff === 0;
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents || '{}');
    if (!verifySecret(body.secret)) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Unauthorized secret' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    initializePariCollectionWorkbook();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var action = body.action || '';
    var payload = body.payload || {};

    if (action === 'register_customer_coupon' && payload.customer && payload.coupon) {
      upsertRow(ss.getSheetByName(SHEET_TABS.CUSTOMERS), 0, [
        payload.customer.id,
        payload.customer.name,
        payload.customer.phone,
        payload.customer.city || '',
        payload.customer.birthday || '',
        payload.customer.favoriteCategory || '',
        payload.customer.whatsappOptIn,
        payload.customer.segment,
        payload.customer.totalSpent,
        payload.customer.visitCount,
        payload.customer.lastVisitAt,
        payload.customer.createdAt,
      ]);
      upsertRow(ss.getSheetByName(SHEET_TABS.COUPONS), 0, couponToRow(payload.coupon));
    } else if (action === 'issue_coupon' || action === 'redeem_coupon' || action === 'update_coupon') {
      if (payload.coupon) {
        upsertRow(ss.getSheetByName(SHEET_TABS.COUPONS), 0, couponToRow(payload.coupon));
      }
    } else if (action === 'scratch_card' && payload.code) {
      updateCouponScratch(ss.getSheetByName(SHEET_TABS.COUPONS), payload.code, payload.scratchedAt);
    } else if (action === 'record_purchase' && payload.purchase) {
      var p = payload.purchase;
      ss.getSheetByName(SHEET_TABS.PURCHASES).appendRow([
        p.id, p.customerId, p.customerName, p.customerPhone, p.amount,
        p.itemsSummary, p.couponCode || '', p.discountApplied || 0, p.recordedBy, p.createdAt,
      ]);
    } else if (action === 'create_campaign' && payload.campaign) {
      var cmp = payload.campaign;
      upsertRow(ss.getSheetByName(SHEET_TABS.CAMPAIGNS), 0, [
        cmp.id, cmp.name, cmp.channel, cmp.defaultRewardId, cmp.expiryDays,
        cmp.active, cmp.issuedCount, cmp.redeemedCount, cmp.createdAt,
      ]);
    } else if (action === 'update_settings' && payload.settings) {
      var setSheet = ss.getSheetByName(SHEET_TABS.SETTINGS);
      Object.keys(payload.settings).forEach(function (key) {
        upsertRow(setSheet, 0, [key, String(payload.settings[key])]);
      });
    } else if (action === 'full_sync') {
      (payload.customers || []).forEach(function (c) {
        upsertRow(ss.getSheetByName(SHEET_TABS.CUSTOMERS), 0, [
          c.id, c.name, c.phone, c.city || '', c.birthday || '', c.favoriteCategory || '',
          c.whatsappOptIn, c.segment, c.totalSpent, c.visitCount, c.lastVisitAt, c.createdAt,
        ]);
      });
      (payload.coupons || []).forEach(function (cp) {
        upsertRow(ss.getSheetByName(SHEET_TABS.COUPONS), 0, couponToRow(cp));
      });
    }

    appendAudit(ss.getSheetByName(SHEET_TABS.AUDIT_LOGS), action, payload);

    return ContentService.createTextOutput(JSON.stringify({ ok: true, action: action }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function couponToRow(c) {
  return [
    c.code, c.customerId, c.customerName, c.customerPhone, c.rewardId,
    c.rewardTitle, c.minSpend, c.issuedAt, c.expiryDate, c.scratched,
    c.scratchedAt || '', c.redeemed, c.redeemedAt || '', c.redeemedBy || '',
    c.billAmount || '', c.campaignId || '',
  ];
}

function upsertRow(sheet, keyColIndex, rowValues) {
  var data = sheet.getDataRange().getValues();
  var key = String(rowValues[keyColIndex]);
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][keyColIndex]) === key) {
      sheet.getRange(i + 1, 1, 1, rowValues.length).setValues([rowValues]);
      return;
    }
  }
  sheet.appendRow(rowValues);
}

function updateCouponScratch(sheet, code, scratchedAt) {
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).toUpperCase() === String(code).toUpperCase()) {
      sheet.getRange(i + 1, 10).setValue(true);
      sheet.getRange(i + 1, 11).setValue(scratchedAt || new Date().toISOString());
      return;
    }
  }
}

function appendAudit(sheet, action, payload) {
  var target = (payload && payload.coupon && payload.coupon.code) || (payload && payload.code) || 'CRM';
  sheet.appendRow(['LOG-' + Date.now(), 'Bridge', action, target, 'Synced via Express/Netlify', new Date().toISOString()]);
}
