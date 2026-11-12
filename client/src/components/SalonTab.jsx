import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import CategorySelect from "./CategorySelect.jsx";
import { categoriesFor } from "../categories.js";

const SALON_CATEGORIES = categoriesFor("salon");

const STATUS_LABELS = {
  cancelled: "Cancel",
  completed: "Complete",
  confirmed: "Confirm",
  "no-show": "No show",
};

export default function SalonTab({ isOwner }) {
  const [services, setServices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [serviceForm, setServiceForm] = useState({ category: "", durationMinutes: "", name: "", price: "" });
  const [bookingForm, setBookingForm] = useState({ customerName: "", customerPhone: "", date: "", serviceId: "", staffName: "", time: "" });

  const loadAll = useCallback(async () => {
    const [serviceData, bookingData] = await Promise.all([api("/services"), api("/bookings")]);
    setServices(serviceData.services);
    setBookings(bookingData.bookings);
  }, []);

  useEffect(() => {
    loadAll().catch((err) => setError(err.message));
  }, [loadAll]);

  async function handleService(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/services", {
        body: JSON.stringify({
          category: serviceForm.category || SALON_CATEGORIES[0],
          durationMinutes: Number(serviceForm.durationMinutes),
          name: serviceForm.name,
          price: Number(serviceForm.price),
        }),
        method: "POST",
      });
      setMessage("Service added");
      setServiceForm({ category: "", durationMinutes: "", name: "", price: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleBooking(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const data = await api("/bookings", {
        body: JSON.stringify({
          customerName: bookingForm.customerName,
          customerPhone: bookingForm.customerPhone,
          date: bookingForm.date,
          serviceId: bookingForm.serviceId,
          staffName: bookingForm.staffName,
          time: bookingForm.time,
        }),
        method: "POST",
      });
      setMessage(`Booking confirmed for ${data.booking.customerName} at ${data.booking.time}`);
      setBookingForm({ customerName: "", customerPhone: "", date: "", serviceId: "", staffName: "", time: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStatus(booking, status) {
    setError("");
    try {
      await api(`/bookings/${booking.id}`, { body: JSON.stringify({ status }), method: "PUT" });
      setMessage(`Booking ${STATUS_LABELS[status]} done`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="mt-4 space-y-6">
      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold">Services</h2>
        <p className="text-sm text-stone-600">Services with price and duration. Walk in billing works from the New Sale tab, with product sales on the same bill.</p>
        {error ? <p className="mt-3 text-sm font-bold text-red-700">{error}</p> : null}
        {message ? <p className="mt-3 text-sm font-bold text-leaf">{message}</p> : null}
        {services.length === 0 ? (
          <p className="mt-3 text-stone-600">No services yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-stone-200">
            {services.map((service) => (
              <li className="flex flex-wrap items-center justify-between gap-3 py-2" key={service.id}>
                <div>
                  <p className="font-bold">{service.name}</p>
                  <p className="text-sm text-stone-600">
                    {service.category} | {service.durationMinutes} minutes
                  </p>
                </div>
                <span className="font-bold">Rs {service.price}</span>
              </li>
            ))}
          </ul>
        )}
        {isOwner ? (
          <form className="mt-4 grid gap-3 md:grid-cols-4" onSubmit={handleService}>
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })} placeholder="Service name" required value={serviceForm.name} />
            <CategorySelect categories={SALON_CATEGORIES} onChange={(value) => setServiceForm({ ...serviceForm, category: value })} value={serviceForm.category} />
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" min="0" onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })} placeholder="Price" required type="number" value={serviceForm.price} />
            <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" min="5" onChange={(e) => setServiceForm({ ...serviceForm, durationMinutes: e.target.value })} placeholder="Duration in minutes" required type="number" value={serviceForm.durationMinutes} />
            <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" type="submit">
              Add service
            </button>
          </form>
        ) : null}
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold">Bookings</h2>
        <p className="text-sm text-stone-600">A staff member cannot be booked twice at the same time. Cancelled bookings free the slot again.</p>
        <form className="mt-4 grid gap-3 md:grid-cols-3" onSubmit={handleBooking}>
          <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setBookingForm({ ...bookingForm, customerName: e.target.value })} placeholder="Customer name" required value={bookingForm.customerName} />
          <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setBookingForm({ ...bookingForm, customerPhone: e.target.value })} placeholder="Customer phone" value={bookingForm.customerPhone} />
          <select
            className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
            onChange={(e) => setBookingForm({ ...bookingForm, serviceId: e.target.value })}
            required
            value={bookingForm.serviceId}
          >
            <option value="">Select service</option>
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name} | Rs {service.price} | {service.durationMinutes} min
              </option>
            ))}
          </select>
          <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setBookingForm({ ...bookingForm, staffName: e.target.value })} placeholder="Staff name" required value={bookingForm.staffName} />
          <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setBookingForm({ ...bookingForm, date: e.target.value })} required type="date" value={bookingForm.date} />
          <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setBookingForm({ ...bookingForm, time: e.target.value })} required type="time" value={bookingForm.time} />
          <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" type="submit">
            Book
          </button>
        </form>
        {bookings.length === 0 ? (
          <p className="mt-4 text-stone-600">No bookings yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-stone-200">
            {bookings.map((booking) => (
              <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={booking.id}>
                <div>
                  <p className="font-bold">
                    {booking.customerName} | {booking.serviceName}
                  </p>
                  <p className="text-sm text-stone-600">
                    {booking.date} at {booking.time} | {booking.staffName} | Rs {booking.price} | {booking.status}
                  </p>
                </div>
                {isOwner ? (
                  <div className="flex flex-wrap gap-2">
                    {booking.status === "confirmed" ? (
                      <>
                        <button className="rounded-md bg-emerald-100 px-3 py-2 font-bold text-leaf" onClick={() => handleStatus(booking, "completed")} type="button">
                          Complete
                        </button>
                        <button className="rounded-md bg-rose-100 px-3 py-2 font-bold text-rose-700" onClick={() => handleStatus(booking, "cancelled")} type="button">
                          Cancel
                        </button>
                        <button className="rounded-md bg-amber-100 px-3 py-2 font-bold text-amber-800" onClick={() => handleStatus(booking, "no-show")} type="button">
                          No show
                        </button>
                      </>
                    ) : null}
                    {booking.status === "cancelled" || booking.status === "no-show" ? (
                      <button className="rounded-md bg-teal px-3 py-2 font-bold text-white" onClick={() => handleStatus(booking, "confirmed")} type="button">
                        Confirm again
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
