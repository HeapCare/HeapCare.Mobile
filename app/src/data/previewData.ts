import type {
  AppointmentItemSummary,
  InvoiceItemSummary,
  PatientItemSummary,
  PortalAppointmentItem,
  QueueItemSummary,
} from "../api/heapcareApi";

export const previewQueue: QueueItemSummary[] = [
  {
    id: "q-1",
    tokenNumber: "01",
    patientName: "Aarav QA Test",
    departmentName: "General Medicine",
    status: "InProgress",
    checkedInAt: "09:15 AM",
  },
  {
    id: "q-2",
    tokenNumber: "02",
    patientName: "Meera Nair",
    departmentName: "General Medicine",
    status: "Called",
    checkedInAt: "09:24 AM",
  },
  {
    id: "q-3",
    tokenNumber: "03",
    patientName: "Rohan Deshmukh",
    departmentName: "Orthopaedics",
    status: "Waiting",
    checkedInAt: "09:38 AM",
  },
  {
    id: "q-4",
    tokenNumber: "04",
    patientName: "Sneha Kulkarni",
    departmentName: "Paediatrics",
    status: "Waiting",
    checkedInAt: "09:49 AM",
  },
];

export const previewAppointments: AppointmentItemSummary[] = [
  {
    id: "apt-1",
    patientName: "Aarav QA Test",
    doctorName: "Dr. Priya QA",
    departmentName: "General Medicine",
    startsAtUtc: "2026-12-30T08:30:00Z",
    status: "Booked",
  },
  {
    id: "apt-2",
    patientName: "Kavita Sharma",
    doctorName: "Dr. Arjun Rao",
    departmentName: "Cardiology",
    startsAtUtc: "2026-12-30T09:30:00Z",
    status: "CheckedIn",
  },
  {
    id: "apt-3",
    patientName: "Vikram Patel",
    doctorName: "Dr. Priya QA",
    departmentName: "General Medicine",
    startsAtUtc: "2026-12-30T11:00:00Z",
    status: "Booked",
  },
];

export const previewPatients: PatientItemSummary[] = [
  {
    id: "pat-1",
    mrn: "SGH-QA000001",
    fullName: "Aarav QA Test",
    gender: "Male",
    dateOfBirth: "1992-05-14",
    phoneNumber: "+91 90000 00001",
  },
  {
    id: "pat-2",
    mrn: "SGH-QA000002",
    fullName: "Meera Nair",
    gender: "Female",
    dateOfBirth: "1988-11-03",
    phoneNumber: "+91 90000 00002",
  },
  {
    id: "pat-3",
    mrn: "SGH-QA000003",
    fullName: "Rohan Deshmukh",
    gender: "Male",
    dateOfBirth: "1979-02-21",
    phoneNumber: "+91 90000 00003",
  },
];

export const previewInvoices: InvoiceItemSummary[] = [
  {
    id: "inv-1",
    invoiceNumber: "INV-20261228-E8800150",
    patientName: "Aarav QA Test",
    totalAmount: 500,
    balanceDue: 0,
    status: "Paid",
    issuedAtUtc: "2026-12-28T06:20:00Z",
  },
  {
    id: "inv-2",
    invoiceNumber: "INV-20261230-A1023411",
    patientName: "Meera Nair",
    totalAmount: 1200,
    balanceDue: 400,
    status: "PartiallyPaid",
    issuedAtUtc: "2026-12-30T04:10:00Z",
  },
  {
    id: "inv-3",
    invoiceNumber: "INV-20261230-B7729004",
    patientName: "Rohan Deshmukh",
    totalAmount: 750,
    balanceDue: 750,
    status: "Pending",
    issuedAtUtc: "2026-12-30T04:45:00Z",
  },
];

export const previewPortalAppointments: PortalAppointmentItem[] = [
  {
    appointmentId: "papt-1",
    hospitalId: "sgh-qa",
    departmentName: "General Medicine",
    startsAtUtc: "2026-12-31T05:30:00Z",
    status: "Booked",
  },
  {
    appointmentId: "papt-2",
    hospitalId: "sgh-qa",
    departmentName: "Diagnostics / Lab",
    startsAtUtc: "2027-01-03T04:00:00Z",
    status: "Booked",
  },
];
