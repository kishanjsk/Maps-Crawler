import ExcelJS from "exceljs";

export async function buildExcelBuffer(venues) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Venues");

  sheet.columns = [
    { header: "Venue Name", key: "venueName", width: 30 },
    { header: "Area/Location", key: "areaLocation", width: 35 },
    { header: "Slot Timings", key: "slotTimings", width: 40 },
    { header: "Price (Per Hour)", key: "pricePerHour", width: 20 },
    { header: "Owner Contact", key: "ownerContact", width: 20 },
    { header: "Status (Booked/Open)", key: "status", width: 22 },
    { header: "Notes", key: "notes", width: 40 },
    { header: "Source URL", key: "sourceUrl", width: 40 },
    { header: "Last Updated At", key: "lastUpdatedAt", width: 24 }
  ];

  for (const venue of venues) {
    sheet.addRow(venue);
  }

  sheet.getRow(1).font = { bold: true };
  return workbook.xlsx.writeBuffer();
}
