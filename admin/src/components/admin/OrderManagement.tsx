import React, { useState, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  Search,
  Filter,
  MoreVertical,
  Eye,
  CheckCircle2,
  Package,
  Truck,
  History,
  Loader2,
} from "lucide-react";
import { useAdminStore } from "../../store/adminStore";
import { Order, OrderStatus, PaymentStatus } from "../../types/admin";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Badge } from "../ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";

const StatusBadge = ({ status }: { status: OrderStatus }) => {
  const styles = {
    pending: "bg-warning-soft text-warning-foreground",
    processed: "bg-primary-soft text-primary-hover",
    shipped: "bg-primary-border text-primary-hover",
    delivered: "bg-success-soft text-success-foreground",
    cancelled: "bg-error-soft text-error-foreground",
  };

  return (
    <Badge
      variant="outline"
      className={`${styles[status]} border-none font-medium capitalize px-3 py-1 rounded-full`}
    >
      {status}
    </Badge>
  );
};

export const OrderManagement: React.FC = () => {
  const {
    orders,
    loading,
    fetchOrders,
    updateOrderStatus,
    updateOrderPayment,
  } = useAdminStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("unpaid");
  const [paymentReference, setPaymentReference] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customer.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === "all" || order.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleStatusUpdate = async (orderId: string, status: OrderStatus) => {
    try {
      await updateOrderStatus(orderId, status);
      toast.success(`Order status updated to ${status}`);
    } catch (error) {
      toast.error("Failed to update order status");
    }
  };

  const openOrderDetails = (order: Order) => {
    setSelectedOrder(order);
    setPaymentStatus(order.paymentStatus ?? "unpaid");
    setPaymentReference(order.paymentReference ?? "");
  };

  const handlePaymentUpdate = async () => {
    if (!selectedOrder) return;
    setSavingPayment(true);
    try {
      const updatedOrder = await updateOrderPayment(
        selectedOrder.id,
        paymentStatus,
        paymentReference.trim(),
      );
      setSelectedOrder(updatedOrder);
      toast.success("Order payment details updated");
    } catch (error) {
      toast.error("Failed to update order payment details");
    } finally {
      setSavingPayment(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search order ID or customer email..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
          {["all", "pending", "processed", "shipped", "delivered"].map((s) => (
            <Button
              key={s}
              variant={statusFilter === s ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter(s as any)}
              className="capitalize shrink-0"
            >
              {s}
            </Button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-neutral-100 overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-neutral-50 hover:bg-neutral-50 border-b border-neutral-100">
              <TableHead className="w-[150px]">Order ID</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredOrders.map((order) => (
              <TableRow
                key={order.id}
                className="hover:bg-neutral-50/50 transition-colors border-b border-neutral-100"
              >
                <TableCell className="font-mono font-medium text-xs">
                  {order.id}
                </TableCell>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-medium">
                      {order.customer.firstName} {order.customer.lastName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {order.customer.email}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {format(new Date(order.date), "MMM dd, yyyy")}
                </TableCell>
                <TableCell className="font-semibold">
                  Br {order.total.toLocaleString()}
                </TableCell>
                <TableCell>
                  <StatusBadge status={order.status} />
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openOrderDetails(order)}
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem
                          onClick={() =>
                            handleStatusUpdate(order.id, "processed")
                          }
                          className="gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4 text-success-foreground" />{" "}
                          Mark as Processed
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            handleStatusUpdate(order.id, "shipped")
                          }
                          className="gap-2"
                        >
                          <Truck className="w-4 h-4 text-primary" /> Mark as
                          Shipped
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            handleStatusUpdate(order.id, "delivered")
                          }
                          className="gap-2"
                        >
                          <Package className="w-4 h-4 text-primary" /> Mark as
                          Delivered
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Order Details Dialog */}
      <Dialog
        open={!!selectedOrder}
        onOpenChange={(open) => !open && setSelectedOrder(null)}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Order Details
              {selectedOrder && <StatusBadge status={selectedOrder.status} />}
            </DialogTitle>
            <DialogDescription>
              Order ID: {selectedOrder?.id} • Placed on{" "}
              {selectedOrder && format(new Date(selectedOrder.date), "PPP p")}
            </DialogDescription>
          </DialogHeader>

          {selectedOrder && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-4">
              <div className="space-y-4">
                <h4 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
                  Customer Info
                </h4>
                <div className="space-y-2">
                  <p className="font-medium">
                    {selectedOrder.customer.firstName}{" "}
                    {selectedOrder.customer.lastName}
                  </p>
                  <p className="text-sm text-neutral-600">
                    {selectedOrder.customer.email}
                  </p>
                  <p className="text-sm text-neutral-600">
                    {selectedOrder.customer.phone}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
                  Order Summary
                </h4>
                <div className="space-y-3">
                  {selectedOrder.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between items-center text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 flex items-center justify-center bg-neutral-100 rounded text-[10px] font-bold">
                          {item.quantity}
                        </span>
                        {item.name}
                      </span>
                      <span className="font-medium">
                        Br {(item.price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  ))}
                  <div className="pt-3 border-t border-neutral-100 flex justify-between items-center font-bold">
                    <span>Total</span>
                    <span className="text-lg">
                      Br {selectedOrder.total.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-8 border-t border-neutral-100 pt-6">
                <div className="space-y-4">
                  <h4 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
                    Delivery Information
                  </h4>
                  <div className="space-y-2 text-sm text-neutral-600">
                    <p>
                      Method:{" "}
                      <span className="capitalize">
                        {selectedOrder.delivery?.method ?? "Not provided"}
                      </span>
                    </p>
                    {selectedOrder.delivery?.city && (
                      <p>City: {selectedOrder.delivery.city}</p>
                    )}
                    {selectedOrder.delivery?.address && (
                      <p>Address: {selectedOrder.delivery.address}</p>
                    )}
                    {selectedOrder.delivery?.notes && (
                      <p>Notes: {selectedOrder.delivery.notes}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
                    Payment Information
                  </h4>
                  <p className="text-sm text-neutral-600 capitalize">
                    Method:{" "}
                    {selectedOrder.paymentMethod?.replace(/_/g, " ") ??
                      "Not provided"}
                  </p>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-neutral-600">
                      Payment status
                    </label>
                    <select
                      className="w-full rounded-md border border-neutral-200 px-3 py-2 text-sm"
                      value={paymentStatus}
                      onChange={(event) =>
                        setPaymentStatus(event.target.value as PaymentStatus)
                      }
                    >
                      <option value="unpaid">Unpaid</option>
                      <option value="paid">Paid</option>
                      <option value="refunded">Refunded</option>
                    </select>
                    <label className="text-xs font-medium text-neutral-600">
                      Payment reference
                    </label>
                    <Input
                      value={paymentReference}
                      maxLength={200}
                      onChange={(event) =>
                        setPaymentReference(event.target.value)
                      }
                      placeholder="Transaction or transfer reference"
                    />
                    <Button
                      type="button"
                      onClick={handlePaymentUpdate}
                      disabled={savingPayment}
                    >
                      {savingPayment ? "Saving..." : "Save payment details"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedOrder(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
