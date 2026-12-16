const express = require('express');
const { authenticateToken } = require('../middlewares/authMiddleware');
const { authorizeRoles } = require('../middlewares/authorization');
const { uploadProofImage } = require('../middlewares/uploadMedia');
const owner = require('../controllers/operations/ownerController');
const kitchen = require('../controllers/operations/kitchenController');
const pos = require('../controllers/operations/posController');
const logistics = require('../controllers/operations/logisticsController');
const partner = require('../controllers/operations/partnerController');
const reports = require('../controllers/operations/reportsController');

const router = express.Router();
const ownerOnly = [authenticateToken, authorizeRoles('owner')];
const kitchenAccess = [authenticateToken, authorizeRoles('owner', 'kitchen')];
const batchAccess = [authenticateToken, authorizeRoles('owner', 'kitchen', 'pos', 'courier')];
const posAccess = [authenticateToken, authorizeRoles('owner', 'pos')];
const courierAccess = [authenticateToken, authorizeRoles('owner', 'courier')];


router.get('/owner/dashboard', ...ownerOnly, owner.dashboard);
router.get('/owner/audit-logs', ...ownerOnly, owner.listAuditLogs);
router.get('/owner/partners', ...ownerOnly, owner.listPartners);
router.post('/owner/partners', ...ownerOnly, owner.createPartner);
router.patch('/owner/partners/:partnerId', ...ownerOnly, owner.updatePartner);
router.get('/owner/partners/:partnerId/inventory', ...ownerOnly, reports.getPartnerInventory);
router.get('/owner/partners/:partnerId/sales', ...ownerOnly, reports.listPartnerSales);
router.get('/owner/partners/:partnerId/settlement', ...ownerOnly, reports.getPartnerSettlement);
router.get('/owner/settlements', ...ownerOnly, reports.listSettlements);
router.get('/owner/prices', ...ownerOnly, owner.getPrices);
router.patch('/owner/prices', ...ownerOnly, owner.updatePrices);
router.get('/owner/assets', ...ownerOnly, owner.listAssets);
router.post('/owner/assets', ...ownerOnly, owner.createAsset);
router.patch('/owner/assets/:assetId', ...ownerOnly, owner.updateAsset);
router.post('/owner/assets/:assetId/approve-writeoff', ...ownerOnly, owner.approveAssetWriteoff);
router.get('/owner/users', ...ownerOnly, owner.listUsers);
router.post('/owner/users', ...ownerOnly, owner.createUser);
router.patch('/owner/users/:email', ...ownerOnly, owner.updateUser);
router.get('/owner/orders', ...ownerOnly, reports.listOrders);
router.patch('/owner/orders/:orderId/review', ...ownerOnly, owner.reviewOrder);
router.get('/owner/claims', ...ownerOnly, reports.listClaims);
router.patch('/owner/claims/:claimId/review', ...ownerOnly, owner.reviewClaim);
router.get('/owner/settlements/:partnerId', ...ownerOnly, reports.getPartnerSettlement);
router.post('/owner/manifests', ...ownerOnly, owner.createManualManifest);
router.get('/owner/manifests', ...ownerOnly, reports.listManifests);
router.post('/owner/manifests/:manifestId/cancel', ...ownerOnly, owner.cancelManifest);

router.get('/kitchen/ingredients', ...kitchenAccess, kitchen.listIngredients);
router.post('/kitchen/ingredients', ...kitchenAccess, kitchen.createIngredient);
router.patch('/kitchen/ingredients/:ingredientId', ...kitchenAccess, kitchen.updateIngredient);
router.get('/kitchen/recipe', ...kitchenAccess, kitchen.getRecipe);
router.put('/kitchen/recipe', ...kitchenAccess, kitchen.updateRecipe);
router.get('/kitchen/recipes', ...kitchenAccess, kitchen.listRecipes);
router.post('/kitchen/recipes', ...kitchenAccess, kitchen.createRecipe);
router.put('/kitchen/recipes/:recipeId', ...kitchenAccess, kitchen.updateRecipeById);
router.delete('/kitchen/recipes/:recipeId', ...kitchenAccess, kitchen.deleteRecipe);
router.post('/kitchen/recipes/:recipeId/activate', ...kitchenAccess, kitchen.activateRecipe);
router.get('/kitchen/batches', ...batchAccess, kitchen.listBatches);
router.get('/kitchen/movements', ...kitchenAccess, kitchen.listInventoryMovements);
router.get('/kitchen/purchase-orders', ...kitchenAccess, kitchen.listPurchaseOrders);
router.post('/kitchen/purchase-orders', ...kitchenAccess, kitchen.createPurchaseOrder);
router.post('/kitchen/purchase-orders/:orderId/receive', ...kitchenAccess, kitchen.receivePurchaseOrder);
router.get('/kitchen/production', ...kitchenAccess, kitchen.listProductions);
router.post('/kitchen/production', ...kitchenAccess, kitchen.createProduction);
router.post('/kitchen/adjustments', ...kitchenAccess, kitchen.createIngredientAdjustment);

router.get('/pos/products', ...posAccess, pos.getPosProducts);
router.post('/pos/products', ...posAccess, pos.createPosProduct);
router.delete('/pos/products/:productId', ...posAccess, pos.deletePosProduct);
router.get('/pos/shifts/current', ...posAccess, pos.getCurrentShift);
router.post('/pos/shifts/open', ...posAccess, pos.openShift);
router.post('/pos/shifts/close', ...posAccess, pos.closeShift);
router.get('/pos/shifts/:shiftId/sales', ...posAccess, pos.listShiftSales);
router.post('/pos/sales', ...posAccess, pos.checkout);
router.post('/pos/spoilage', ...posAccess, pos.reportSpoilage);

router.get('/logistics/manifests', ...courierAccess, reports.listManifests);
router.post('/logistics/manifests/:manifestId/claim', authenticateToken, authorizeRoles('courier'), logistics.claimManifest);
// Endpoint serah terima & konfirmasi e-POD kurir (mendukung POST dan PATCH + upload multipart)
router.post('/logistics/manifests/:manifestId/deliver', ...courierAccess, uploadProofImage('photo'), logistics.confirmDelivery);
router.patch('/logistics/manifests/:manifestId/deliver', ...courierAccess, uploadProofImage('photo'), logistics.confirmDelivery);


router.get('/partner/inventory', authenticateToken, authorizeRoles('partner'), reports.getPartnerInventory);
router.post('/partner/sales', authenticateToken, authorizeRoles('partner'), partner.createPartnerSale);
router.get('/partner/sales', authenticateToken, authorizeRoles('partner'), reports.listPartnerSales);
router.post('/partner/orders', authenticateToken, authorizeRoles('partner'), partner.createOrder);
router.get('/partner/orders', authenticateToken, authorizeRoles('partner'), reports.listOrders);
router.post('/partner/claims', authenticateToken, authorizeRoles('partner'), partner.createClaim);
router.get('/partner/claims', authenticateToken, authorizeRoles('partner'), reports.listClaims);
router.get('/partner/settlement', authenticateToken, authorizeRoles('partner'), reports.getPartnerSettlement);


module.exports = router;
