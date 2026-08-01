const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.join(__dirname, '.env') });

const Supplier = require('./src/models/Supplier');
const Material = require('./src/models/Material');

async function backfill() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const suppliers = await Supplier.find({ isDeleted: false });
  let updated = 0;

  for (const supplier of suppliers) {
    if (!supplier.materials || supplier.materials.length === 0) continue;

    for (const item of supplier.materials) {
      if (!item.materialName) continue;

      const material = await Material.findOne({ name: item.materialName, isDeleted: false });
      if (material && !material.supplier) {
        await Material.findOneAndUpdate(
          { _id: material._id },
          { supplier: supplier._id, supplierId: supplier.supplierId, supplierName: supplier.supplierName }
        );
        console.log(`Updated: ${material.materialCode} (${material.name}) -> ${supplier.supplierId} (${supplier._id})`);
        updated++;
      }
    }
  }

  console.log(`\nDone. Updated ${updated} materials.`);
  await mongoose.disconnect();
}

backfill().catch(console.error);
