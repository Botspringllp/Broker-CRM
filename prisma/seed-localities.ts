/**
 * Development-Only Seed Script for Verified Locality Master & Sample Societies
 * Strictly fictional demo owner contacts for local testing of locality validation and matching.
 * Idempotent: safe to run multiple times without overwriting or deleting existing records.
 */

import {
  PrismaClient,
  TransactionType,
  FurnishingStatus,
  PropertyType,
  AreaUnitType,
  ConstructionStatus,
  SupplyValidationStatus,
  PropertyAvailabilityStatus,
} from "@prisma/client";

const prisma = new PrismaClient();

interface MockLocalityInput {
  name: string;
  city: string;
  state: string;
  pincode?: string;
  latitude: number;
  longitude: number;
}

const MOCK_LOCALITIES: MockLocalityInput[] = [
  // Noida (including Sector 137 from management test sheet)
  { name: "Sector 137", city: "Noida", state: "UP", pincode: "201305", latitude: 28.5083, longitude: 77.4096 },
  { name: "Sector 135", city: "Noida", state: "UP", pincode: "201304", latitude: 28.4981, longitude: 77.4025 },
  { name: "Sector 136", city: "Noida", state: "UP", pincode: "201305", latitude: 28.5042, longitude: 77.4011 },
  { name: "Sector 142", city: "Noida", state: "UP", pincode: "201305", latitude: 28.5005, longitude: 77.4128 },
  { name: "Sector 143", city: "Noida", state: "UP", pincode: "201305", latitude: 28.5021, longitude: 77.4235 },
  { name: "Sector 144", city: "Noida", state: "UP", pincode: "201306", latitude: 28.4902, longitude: 77.4248 },
  { name: "Sector 150", city: "Noida", state: "UP", pincode: "201310", latitude: 28.4368, longitude: 77.4795 },
  { name: "Sector 168", city: "Noida", state: "UP", pincode: "201305", latitude: 28.4915, longitude: 77.4059 },
  { name: "Sector 75", city: "Noida", state: "UP", pincode: "201301", latitude: 28.5746, longitude: 77.3812 },
  { name: "Sector 76", city: "Noida", state: "UP", pincode: "201301", latitude: 28.5698, longitude: 77.3886 },
  { name: "Sector 78", city: "Noida", state: "UP", pincode: "201305", latitude: 28.5675, longitude: 77.3924 },
  { name: "Sector 79", city: "Noida", state: "UP", pincode: "201305", latitude: 28.5632, longitude: 77.4018 },
  { name: "Sector 62", city: "Noida", state: "UP", pincode: "201309", latitude: 28.6279, longitude: 77.3649 },
  { name: "Noida Extension", city: "Noida", state: "UP", pincode: "201306", latitude: 28.6009, longitude: 77.4425 },

  // Gurugram
  { name: "Golf Course Road", city: "Gurugram", state: "Haryana", pincode: "122002", latitude: 28.4423, longitude: 77.0991 },
  { name: "DLF Phase 5", city: "Gurugram", state: "Haryana", pincode: "122009", latitude: 28.4362, longitude: 77.0975 },
  { name: "DLF Phase 4", city: "Gurugram", state: "Haryana", pincode: "122002", latitude: 28.4664, longitude: 77.0846 },
  { name: "DLF Phase 3", city: "Gurugram", state: "Haryana", pincode: "122010", latitude: 28.4936, longitude: 77.0981 },
  { name: "DLF Phase 2", city: "Gurugram", state: "Haryana", pincode: "122002", latitude: 28.4875, longitude: 77.0844 },
  { name: "DLF Phase 1", city: "Gurugram", state: "Haryana", pincode: "122002", latitude: 28.4774, longitude: 77.0998 },
  { name: "Sohna Road", city: "Gurugram", state: "Haryana", pincode: "122018", latitude: 28.4148, longitude: 77.0405 },
  { name: "Golf Course Extension Road", city: "Gurugram", state: "Haryana", pincode: "122011", latitude: 28.4112, longitude: 77.0748 },
  { name: "Sector 54", city: "Gurugram", state: "Haryana", pincode: "122011", latitude: 28.4365, longitude: 77.1044 },
  { name: "Sector 56", city: "Gurugram", state: "Haryana", pincode: "122011", latitude: 28.4252, longitude: 77.0989 },
  { name: "Sector 57", city: "Gurugram", state: "Haryana", pincode: "122003", latitude: 28.4215, longitude: 77.0785 },
  { name: "Sector 49", city: "Gurugram", state: "Haryana", pincode: "122018", latitude: 28.4139, longitude: 77.0537 },
  { name: "MG Road", city: "Gurugram", state: "Haryana", pincode: "122002", latitude: 28.4801, longitude: 77.0802 },
  { name: "Dwarka Expressway", city: "Gurugram", state: "Haryana", pincode: "122017", latitude: 28.4968, longitude: 76.9951 },

  // Delhi
  { name: "Vasant Vihar", city: "Delhi", state: "Delhi", pincode: "110057", latitude: 28.5603, longitude: 77.1617 },
  { name: "Hauz Khas", city: "Delhi", state: "Delhi", pincode: "110016", latitude: 28.5494, longitude: 77.2001 },
  { name: "Greater Kailash", city: "Delhi", state: "Delhi", pincode: "110048", latitude: 28.5482, longitude: 77.2413 },
  { name: "Defence Colony", city: "Delhi", state: "Delhi", pincode: "110024", latitude: 28.5726, longitude: 77.2325 },
  { name: "Dwarka Sector 10", city: "Delhi", state: "Delhi", pincode: "110075", latitude: 28.5811, longitude: 77.0574 },
];

interface MockPropertyInput {
  key: string;
  societyName: string;
  flatNumber: string;
  localityName: string;
  city: string;
  preference: TransactionType;
  propertyType: PropertyType;
  furnishingStatus: FurnishingStatus;
  constructionStatus: ConstructionStatus;
  bedroomCount: number;
  bathroomCount: number;
  balconyCount: number;
  area: number;
  areaType: AreaUnitType;
  price: number;
  ownerName: string;
  ownerMobile: string;
}

const MOCK_SOCIETY_PROPERTIES: MockPropertyInput[] = [
  // 11 societies in Sector 137, Noida from management test sheet
  {
    key: "noida-137-ajnara-daffodil",
    societyName: "Ajnara Daffodil",
    flatNumber: "Tower B, 902",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.SALE,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.SEMI_FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 3,
    bathroomCount: 3,
    balconyCount: 3,
    area: 1595,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 13500000,
    ownerName: "Demo Owner (Ajnara Daffodil)",
    ownerMobile: "+91 98000 13701",
  },
  {
    key: "noida-137-ajnara-elements",
    societyName: "Ajnara Elements",
    flatNumber: "Tower E, 604",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.RENT,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 2,
    bathroomCount: 2,
    balconyCount: 2,
    area: 1185,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 32000,
    ownerName: "Demo Owner (Ajnara Elements)",
    ownerMobile: "+91 98000 13702",
  },
  {
    key: "noida-137-exotica-fresco",
    societyName: "Exotica Fresco",
    flatNumber: "Tower C, 1103",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.SALE,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.SEMI_FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 3,
    bathroomCount: 3,
    balconyCount: 3,
    area: 1625,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 15500000,
    ownerName: "Demo Owner (Exotica Fresco)",
    ownerMobile: "+91 98000 13703",
  },
  {
    key: "noida-137-gulshan-vivante",
    societyName: "Gulshan Vivante",
    flatNumber: "Tower A, 1401",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.SALE,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 3,
    bathroomCount: 3,
    balconyCount: 4,
    area: 1750,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 17200000,
    ownerName: "Demo Owner (Gulshan Vivante)",
    ownerMobile: "+91 98000 13704",
  },
  {
    key: "noida-137-logix-blossom",
    societyName: "Logix Blossom County",
    flatNumber: "Tower D, 705",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.RENT,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.SEMI_FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 3,
    bathroomCount: 2,
    balconyCount: 2,
    area: 1375,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 34000,
    ownerName: "Demo Owner (Logix Blossom)",
    ownerMobile: "+91 98000 13705",
  },
  {
    key: "noida-137-paramount-floraville",
    societyName: "Paramount Floraville",
    flatNumber: "Tower F, 502",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.SALE,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.UNFURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 2,
    bathroomCount: 2,
    balconyCount: 2,
    area: 1045,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 9200000,
    ownerName: "Demo Owner (Paramount Floraville)",
    ownerMobile: "+91 98000 13706",
  },
  {
    key: "noida-137-paras-tierea",
    societyName: "Paras Tierea",
    flatNumber: "Tower 12, 804",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.RENT,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.SEMI_FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 2,
    bathroomCount: 2,
    balconyCount: 2,
    area: 1120,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 27000,
    ownerName: "Demo Owner (Paras Tierea)",
    ownerMobile: "+91 98000 13707",
  },
  {
    key: "noida-137-purvanchal-royal",
    societyName: "Purvanchal Royal Park",
    flatNumber: "Tower G, 1502",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.SALE,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 4,
    bathroomCount: 4,
    balconyCount: 4,
    area: 2350,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 24500000,
    ownerName: "Demo Owner (Purvanchal Royal)",
    ownerMobile: "+91 98000 13708",
  },
  {
    key: "noida-137-shubhkamna-tech",
    societyName: "Shubhkamna Tech Homes",
    flatNumber: "Tower A, 304",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.SALE,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.UNFURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 2,
    bathroomCount: 2,
    balconyCount: 2,
    area: 1080,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 7800000,
    ownerName: "Demo Owner (Shubhkamna)",
    ownerMobile: "+91 98000 13709",
  },
  {
    key: "noida-137-supertech-ecociti",
    societyName: "Supertech Ecociti",
    flatNumber: "Tower H, 1006",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.RENT,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.SEMI_FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 3,
    bathroomCount: 2,
    balconyCount: 2,
    area: 1375,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 29000,
    ownerName: "Demo Owner (Supertech Ecociti)",
    ownerMobile: "+91 98000 13710",
  },
  {
    key: "noida-137-supertech-ecosuites",
    societyName: "Supertech Eco Suites (Studio Apartments)",
    flatNumber: "Studio 412",
    localityName: "Sector 137",
    city: "Noida",
    preference: TransactionType.RENT,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 1,
    bathroomCount: 1,
    balconyCount: 1,
    area: 540,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 18500,
    ownerName: "Demo Owner (Eco Suites)",
    ownerMobile: "+91 98000 13711",
  },

  // Additional Gurugram & Noida sample properties for cross-locality matching tests
  {
    key: "ggn-gcr-dlf-aralias",
    societyName: "DLF The Aralias",
    flatNumber: "Tower 4, 801",
    localityName: "Golf Course Road",
    city: "Gurugram",
    preference: TransactionType.RENT,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 4,
    bathroomCount: 5,
    balconyCount: 3,
    area: 5800,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 350000,
    ownerName: "Demo Owner (Aralias)",
    ownerMobile: "+91 98000 12201",
  },
  {
    key: "ggn-dlf5-crest",
    societyName: "DLF The Crest",
    flatNumber: "Tower 3, 1202",
    localityName: "DLF Phase 5",
    city: "Gurugram",
    preference: TransactionType.SALE,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.SEMI_FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 3,
    bathroomCount: 4,
    balconyCount: 3,
    area: 2650,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 75000000,
    ownerName: "Demo Owner (The Crest)",
    ownerMobile: "+91 98000 12202",
  },
  {
    key: "noida-150-tata-eureka",
    societyName: "Tata Eureka Park",
    flatNumber: "Tower 2, 1104",
    localityName: "Sector 150",
    city: "Noida",
    preference: TransactionType.SALE,
    propertyType: PropertyType.APARTMENT,
    furnishingStatus: FurnishingStatus.SEMI_FURNISHED,
    constructionStatus: ConstructionStatus.READY_TO_MOVE,
    bedroomCount: 3,
    bathroomCount: 2,
    balconyCount: 3,
    area: 1575,
    areaType: AreaUnitType.SUPER_BUILT_UP,
    price: 16500000,
    ownerName: "Demo Owner (Eureka Park)",
    ownerMobile: "+91 98000 15001",
  },
];

async function main() {
  const tenants = await prisma.tenant.findMany({
    where: {
      isActive: true,
      slug: { notIn: ["platform", "platform-system"] },
    },
    select: { id: true, name: true, slug: true },
  });

  if (tenants.length === 0) {
    console.log("No active brokerage tenants found.");
    return;
  }

  console.log(`Seeding ${MOCK_LOCALITIES.length} localities and ${MOCK_SOCIETY_PROPERTIES.length} sample properties for ${tenants.length} active tenant(s)...`);

  for (const tenant of tenants) {
    const localityMap = new Map<string, string>();

    for (const loc of MOCK_LOCALITIES) {
      const record = await prisma.locality.upsert({
        where: {
          tenantId_city_name: {
            tenantId: tenant.id,
            city: loc.city,
            name: loc.name,
          },
        },
        update: {
          state: loc.state,
          pincode: loc.pincode ?? null,
          latitude: loc.latitude,
          longitude: loc.longitude,
        },
        create: {
          tenantId: tenant.id,
          name: loc.name,
          city: loc.city,
          state: loc.state,
          pincode: loc.pincode ?? null,
          latitude: loc.latitude,
          longitude: loc.longitude,
        },
      });
      localityMap.set(`${loc.city.toLowerCase()}::${loc.name.toLowerCase()}`, record.id);
    }

    for (const prop of MOCK_SOCIETY_PROPERTIES) {
      const propId = `seed-${tenant.slug}-${prop.key}`;
      const localityId = localityMap.get(`${prop.city.toLowerCase()}::${prop.localityName.toLowerCase()}`) ?? null;

      await prisma.property.upsert({
        where: {
          id_tenantId: {
            id: propId,
            tenantId: tenant.id,
          },
        },
        update: {
          localityId,
        },
        create: {
          id: propId,
          tenantId: tenant.id,
          societyName: prop.societyName,
          flatNumber: prop.flatNumber,
          localityId,
          localityName: prop.localityName,
          city: prop.city,
          preference: prop.preference,
          propertyType: prop.propertyType,
          furnishingStatus: prop.furnishingStatus,
          constructionStatus: prop.constructionStatus,
          bedroomCount: prop.bedroomCount,
          bathroomCount: prop.bathroomCount,
          balconyCount: prop.balconyCount,
          area: prop.area,
          areaType: prop.areaType,
          price: prop.price,
          ownerName: prop.ownerName,
          ownerMobile: prop.ownerMobile,
          validationStatus: SupplyValidationStatus.VALIDATED,
          availabilityStatus: PropertyAvailabilityStatus.AVAILABLE,
          isActiveSupply: true,
          validatedAt: new Date(),
          amenities: ["Lift", "Power Backup", "Security", "Parking", "Clubhouse"],
        },
      });
    }

    console.log(`✓ Seeded localities & sample properties for tenant: ${tenant.name} (${tenant.slug})`);
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error("Failed to seed localities:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
