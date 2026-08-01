const mongoose = require('mongoose');
const User = require('./src/models/User');
const Material = require('./src/models/Material');
const Project = require('./src/models/Project');
const Counter = require('./src/models/Counter');
const env = require('./src/config/env');

const seed = async () => {
  await mongoose.connect(env.MONGODB_URI);
  console.log('Connected to MongoDB');

  // Create users
  const usersData = [
    { name: 'Admin', email: 'admin@erp.com', password: 'admin123', role: 'admin', scope: 'global', phone: '1234567890' },
    { name: 'Ahmed Khan', email: 'ahmed@erp.com', password: 'pass123', role: 'project_manager', scope: 'global', phone: '1234567891' },
    { name: 'Sara Ali', email: 'sara@erp.com', password: 'pass123', role: 'inventory_manager', scope: 'global', phone: '1234567892' },
    { name: 'Omar Hassan', email: 'omar@erp.com', password: 'pass123', role: 'site_engineer', scope: 'project_specific', phone: '1234567893' },
    { name: 'Fatima Noor', email: 'fatima@erp.com', password: 'pass123', role: 'viewer', scope: 'project_specific', phone: '1234567894' },
  ];

  const users = [];
  for (const u of usersData) {
    let user = await User.findOne({ email: u.email });
    if (!user) {
      const userId = await Counter.getNextSequence('USR');
      user = await User.create({ ...u, userId });
      console.log(`Created user: ${user.name} (${user.email})`);
    } else {
      if (user.scope !== u.scope) {
        user.scope = u.scope;
        await user.save();
        console.log(`Updated user scope: ${user.email} → ${u.scope}`);
      } else {
        console.log(`User exists: ${user.email}`);
      }
    }
    users.push(user);
  }

  // Create materials
  const materialsData = [
    { name: 'LV Fuse 100A', category: 'Electrical', subcategory: 'Fuses', unit: 'pcs', minimumStock: 50, manufacturer: 'ABB', brand: 'ABB' },
    { name: 'LV Fuse 200A', category: 'Electrical', subcategory: 'Fuses', unit: 'pcs', minimumStock: 30, manufacturer: 'ABB', brand: 'ABB' },
    { name: 'MCB 20A', category: 'Electrical', subcategory: 'Circuit Breakers', unit: 'pcs', minimumStock: 100, manufacturer: 'Schneider', brand: 'Schneider' },
    { name: 'MCB 32A', category: 'Electrical', subcategory: 'Circuit Breakers', unit: 'pcs', minimumStock: 80, manufacturer: 'Schneider', brand: 'Schneider' },
    { name: 'MCCB 100A', category: 'Electrical', subcategory: 'Circuit Breakers', unit: 'pcs', minimumStock: 20, manufacturer: 'Schneider', brand: 'Schneider' },
    { name: 'Cable 2.5mm Cu', category: 'Cables', subcategory: 'Power Cables', unit: 'meters', minimumStock: 500, manufacturer: 'Oman Cable', brand: 'Oman' },
    { name: 'Cable 4mm Cu', category: 'Cables', subcategory: 'Power Cables', unit: 'meters', minimumStock: 300, manufacturer: 'Oman Cable', brand: 'Oman' },
    { name: 'Cable 6mm Cu', category: 'Cables', subcategory: 'Power Cables', unit: 'meters', minimumStock: 200, manufacturer: 'Oman Cable', brand: 'Oman' },
    { name: 'Conduit 20mm', category: 'Conduits', subcategory: 'PVC Conduits', unit: 'meters', minimumStock: 200, manufacturer: 'Local', brand: 'Local' },
    { name: 'Conduit 25mm', category: 'Conduits', subcategory: 'PVC Conduits', unit: 'meters', minimumStock: 150, manufacturer: 'Local', brand: 'Local' },
    { name: 'Junction Box 100x100', category: 'Enclosures', subcategory: 'Junction Boxes', unit: 'pcs', minimumStock: 50, manufacturer: 'Schneider', brand: 'Schneider' },
    { name: 'Panel Board 12-Way', category: 'Enclosures', subcategory: 'Panel Boards', unit: 'pcs', minimumStock: 10, manufacturer: 'Schneider', brand: 'Schneider' },
    { name: 'Earth Rod 5/8x8ft', category: 'Earthing', subcategory: 'Earth Rods', unit: 'pcs', minimumStock: 20, manufacturer: 'Local', brand: 'Local' },
    { name: 'Earth Clamp', category: 'Earthing', subcategory: 'Clamps', unit: 'pcs', minimumStock: 100, manufacturer: 'Local', brand: 'Local' },
    { name: 'Cable Tray 300mm', category: 'Cable Management', subcategory: 'Cable Trays', unit: 'meters', minimumStock: 100, manufacturer: 'Local', brand: 'Local' },
  ];

  const materials = [];
  for (const m of materialsData) {
    let material = await Material.findOne({ name: m.name });
    if (!material) {
      const materialCode = await Counter.getNextSequence('MAT');
      material = await Material.create({ ...m, materialCode });
      console.log(`Created material: ${material.name} (${material.materialCode})`);
    } else {
      console.log(`Material exists: ${material.name}`);
    }
    materials.push(material);
  }

  // Create projects
  const projectsData = [
    { name: 'Al Mouj Phase 2', clientName: 'Al Mouj Muscat', siteName: 'Block A', siteAddress: 'Al Mouj Marina', city: 'Muscat', state: 'Muscat', country: 'Oman', status: 'active', priority: 'high', description: 'Residential tower electrical works' },
    { name: 'City Centre Expansion', clientName: 'Oman Mall LLC', siteName: 'East Wing', siteAddress: 'City Centre Qurum', city: 'Muscat', state: 'Muscat', country: 'Oman', status: 'active', priority: 'medium', description: 'Shopping mall expansion electrical' },
    { name: 'Sohar Industrial Park', clientName: 'Sohar Freezone', siteName: 'Warehouse 5', siteAddress: 'Sohar Port Area', city: 'Sohar', state: 'Al Batinah', country: 'Oman', status: 'planning', priority: 'medium', description: 'Industrial warehouse wiring' },
    { name: 'Salalah Resort', clientName: 'Kempinski Hotels', siteName: 'Villa Block', siteAddress: 'Salalah Beach', city: 'Salalah', state: 'Dhofar', country: 'Oman', status: 'completed', priority: 'low', description: 'Resort villa electrical installation' },
  ];

  const projects = [];
  for (const p of projectsData) {
    let project = await Project.findOne({ name: p.name });
    if (!project) {
      const projectId = await Counter.getNextSequence('PRJ');
      project = await Project.create({
        ...p,
        projectId,
        projectManager: users[1]._id,
        assignedTeam: [
          { user: users[1]._id, role: 'project_manager' },
          { user: users[3]._id, role: 'site_engineer' },
        ],
        startDate: new Date('2026-01-15'),
        expectedCompletionDate: new Date('2026-12-31'),
      });
      console.log(`Created project: ${project.name} (${project.projectId})`);
    } else {
      console.log(`Project exists: ${project.name}`);
    }
    projects.push(project);
  }

  console.log('\n--- Seed Complete ---');
  console.log('Users:');
  users.forEach(u => console.log(`  ${u.email} / ${u.role}`));
  console.log(`\nMaterials: ${materials.length} created`);
  console.log(`Projects: ${projects.length} created`);
  process.exit(0);
};

seed().catch((err) => { console.error(err); process.exit(1); });
