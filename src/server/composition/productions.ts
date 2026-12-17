import "server-only";
import { actorIsStaff, ensureMember } from "@/server/composition/platform";
import { announcementRepository } from "@/server/db/announcement-repository";
import { auditionRepository } from "@/server/db/audition-repository";
import { chatRepository } from "@/server/db/chat-repository";
import { licenseRepository } from "@/server/db/license-repository";
import { paymentRepository } from "@/server/db/payment-repository";
import { peopleRepository } from "@/server/db/people-repository";
import { programRepository } from "@/server/db/program-repository";
import { scheduleRepository } from "@/server/db/schedule-repository";
import { scriptDeliveryRepository } from "@/server/db/script-delivery-repository";
import { seatingRepository } from "@/server/db/seating-repository";
import { ticketRepository } from "@/server/db/ticket-repository";
import { createLicenseService } from "@/server/license/license-service";
import { sendAppEmail } from "@/server/mail";
import { createPaymentService } from "@/server/payments/payment-service";
import { createZeffyAdapter } from "@/server/payments/zeffy";
import { createAnnouncementService } from "@/server/productions/announcement-service";
import { createAuditionService } from "@/server/productions/audition-service";
import { createChatService } from "@/server/productions/chat-service";
import { createPeopleService } from "@/server/productions/people-service";
import { createProgramService } from "@/server/productions/program-service";
import { createScheduleService } from "@/server/productions/schedule-service";
import { createScriptDeliveryService } from "@/server/productions/script-delivery-service";
import { sendSms } from "@/server/sms";
import { createSeatingService } from "@/server/tickets/seating-service";
import { createTicketService } from "@/server/tickets/ticket-service";

export function getLicenseService() {
  return createLicenseService(licenseRepository(), ensureMember, actorIsStaff);
}

export function getScriptDeliveryService() {
  return createScriptDeliveryService(scriptDeliveryRepository(), actorIsStaff);
}

export function getPeopleService() {
  return createPeopleService(peopleRepository(), actorIsStaff);
}

export function getAuditionService() {
  return createAuditionService(auditionRepository(), actorIsStaff);
}

export function getScheduleService() {
  return createScheduleService(scheduleRepository());
}

export function getAnnouncementService() {
  return createAnnouncementService(announcementRepository(), { sendEmail: sendAppEmail, sendSms });
}

export function getChatService() {
  return createChatService(chatRepository());
}

export function getTicketService() {
  return createTicketService(ticketRepository(), { isStaff: actorIsStaff });
}

export function getSeatingService() {
  return createSeatingService(seatingRepository());
}

export function getPaymentService() {
  return createPaymentService(paymentRepository(), createZeffyAdapter(), { isStaff: actorIsStaff });
}

export function getProgramService() {
  return createProgramService(programRepository());
}
