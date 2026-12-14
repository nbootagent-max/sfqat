import {PrismaClient} from "@prisma/client";import bcrypt from "bcryptjs";
const prisma=new PrismaClient();
async function main(){
 await prisma.platformSetting.upsert({where:{key:"VAT_RATE"},create:{key:"VAT_RATE",value:process.env.VAT_RATE??"0"},update:{}});
 for(const [key,value] of [["BANK_NAME",process.env.BANK_NAME??""],["BANK_BENEFICIARY",process.env.BANK_BENEFICIARY??""],["BANK_IBAN",process.env.BANK_IBAN??""],["BANK_ACCOUNT",process.env.BANK_ACCOUNT??""]])await prisma.platformSetting.upsert({where:{key},create:{key,value},update:{}});
 const email=process.env.ADMIN_EMAIL?.trim().toLowerCase(),password=process.env.ADMIN_PASSWORD;
 if(email&&password){if(password.length<14)throw new Error("ADMIN_PASSWORD must contain at least 14 characters");const passwordHash=await bcrypt.hash(password,12);await prisma.user.upsert({where:{email},create:{name:process.env.ADMIN_NAME??"مدير المنصة",email,passwordHash,role:"ADMIN"},update:{role:"ADMIN",isActive:true,passwordHash}});console.log("Initial admin account ensured.");}
 else console.log("ADMIN_EMAIL/ADMIN_PASSWORD not set; skipped admin bootstrap.");
}
main().finally(()=>prisma.$disconnect());
