import { formatDate, formatCurrency, daysUntil, toDateInputValue } from '../../utils/formatters';

const SubscriptionTable = ({
    subscriptions = [],
    onEdit,
    onDelete,
    onAdd,
    onToggleAutoPay,
    onQuickStatus,
    loading = false,
    error = false,
    deletingId = null,
    hasActiveFilters = false,
}) => {
    if (loading) {
        return (
            <div className="bg-white border rounded-lg p-8 text-center text-sm text-gray-400 shadow-sm">
                Loading subscriptions...
            </div>
        );
    }

    // Loading failed: don't pretend the list is empty
    if (error && subscriptions.length === 0) {
        return (
            <div className="bg-white border rounded-lg p-8 text-center text-sm text-gray-500 shadow-sm">
                Couldn&apos;t load subscriptions.
            </div>
        );
    }

    if (!subscriptions || subscriptions.length === 0) {
        return (
            <div className="bg-white border rounded-lg p-8 text-center shadow-sm">
                <p className="text-sm font-medium text-gray-700">
                    {hasActiveFilters ? 'No subscriptions match your search filters.' : 'No subscriptions added yet.'}
                </p>
                {onAdd && !hasActiveFilters && (
                    <button
                        onClick={onAdd}
                        className="mt-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-3.5 py-1.5 rounded transition cursor-pointer"
                    >
                        + Add Your First Subscription
                    </button>
                )}
            </div>
        );
    }

    // Shared helper: render status badge
    const renderStatusBadge = (status) => {
        let statusBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        if (status === 'Paused') {
            statusBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        } else if (status === 'Cancelled') {
            statusBadgeClass = 'bg-gray-100 text-gray-600 border-gray-200';
        }
        return (
            <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded border ${statusBadgeClass}`}>
                {status}
            </span>
        );
    };

    // Shared helper: render action buttons
    // singleLine = true keeps all buttons on one row (desktop table)
    const renderActions = (sub, isDeleting, status, singleLine = false) => (
        <div className={`flex items-center gap-1.5 ${singleLine ? 'flex-nowrap whitespace-nowrap justify-end' : 'flex-wrap'}`}>
            {status === 'Active' && (
                <button
                    onClick={() => onQuickStatus && onQuickStatus(sub, 'Paused')}
                    disabled={isDeleting}
                    className="px-2 py-1 text-xs rounded border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 transition cursor-pointer"
                >
                    Pause
                </button>
            )}
            {(status === 'Paused' || status === 'Cancelled') && (
                <button
                    onClick={() => onQuickStatus && onQuickStatus(sub, 'Active')}
                    disabled={isDeleting}
                    className="px-2 py-1 text-xs rounded border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                >
                    Resume
                </button>
            )}
            <button
                onClick={() => onEdit && onEdit(sub)}
                disabled={isDeleting}
                className="px-2 py-1 text-xs rounded border border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 transition cursor-pointer"
            >
                Edit
            </button>
            <button
                onClick={() => onDelete && onDelete(sub._id)}
                disabled={isDeleting}
                className="px-2 py-1 text-xs rounded border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 transition cursor-pointer"
            >
                Delete
            </button>
        </div>
    );

    // Shared helper: render billing cycle + autopay
    const renderCycleAutoPay = (sub, status) => (
        <div className="flex flex-col items-start gap-1">
            <span className="text-xs bg-gray-100 px-2 py-0.5 rounded border capitalize text-gray-700">
                {sub.billingCycle}
            </span>
            {status === 'Active' ? (
                <button
                    type="button"
                    onClick={() => onToggleAutoPay && onToggleAutoPay(sub)}
                    className={`px-1.5 py-0.5 text-[10px] font-medium rounded border cursor-pointer transition ${
                        sub.autoPay
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                    }`}
                    title="Click to toggle auto-pay"
                >
                    AutoPay: {sub.autoPay ? 'ON' : 'OFF'}
                </button>
            ) : (
                <span className="px-1.5 py-0.5 text-[10px] rounded border bg-gray-50 text-gray-400">
                    AutoPay: OFF
                </span>
            )}
        </div>
    );

    // Shared helper: render next billing text
    const renderNextBilling = (sub, status) => {
        if (status === 'Paused') return <span className="text-amber-600 font-medium text-xs">Paused</span>;
        if (status === 'Cancelled') return <span className="text-gray-400 text-xs">Cancelled</span>;
        if (!sub.nextBillingDate) return <span className="text-xs">—</span>;

        // Small hint under the date: due today / tomorrow, or the first payment of a future start date
        const days = daysUntil(sub.nextBillingDate);
        const isFirstPayment = toDateInputValue(sub.startDate) === toDateInputValue(sub.nextBillingDate);
        let hint = '';
        if (days === 0) hint = 'Due today';
        else if (days === 1) hint = 'Tomorrow';
        else if (isFirstPayment) hint = 'First payment';
        // Auto-Pay off: this date is when access ends, not a charge date
        if (!sub.autoPay && !isFirstPayment) hint = days === 0 ? 'Access ends today' : 'Access ends';

        return (
            <span className="text-xs font-medium">
                <span className="whitespace-nowrap">{formatDate(sub.nextBillingDate)}</span>
                {hint && (
                    <span className={`block text-[10px] ${days === 0 ? 'text-amber-600 font-semibold' : 'text-gray-400 font-normal'}`}>
                        {hint}
                    </span>
                )}
            </span>
        );
    };

    return (
        <>
            {/* ── Mobile Card Layout (visible below md) ── */}
            <div className="space-y-3 md:hidden">
                {subscriptions.map((sub) => {
                    const isDeleting = deletingId === sub._id;
                    const status = sub.status || 'Active';

                    return (
                        <div
                            key={sub._id}
                            className={`bg-white border rounded-lg p-4 shadow-sm space-y-2.5 ${isDeleting ? 'opacity-40' : ''}`}
                        >
                            {/* Card Header: Name + Status */}
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-sm text-gray-900 truncate">{sub.name}</span>
                                {renderStatusBadge(status)}
                            </div>

                            {/* Details Grid */}
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                                <div>
                                    <span className="text-gray-400 uppercase tracking-wider text-[10px]">Category</span>
                                    <p className="text-gray-700 font-medium">{sub.category}</p>
                                </div>
                                <div>
                                    <span className="text-gray-400 uppercase tracking-wider text-[10px]">Cost</span>
                                    <p className="text-gray-900 font-bold">{formatCurrency(sub.cost)}</p>
                                </div>
                                <div>
                                    <span className="text-gray-400 uppercase tracking-wider text-[10px]">Next Billing</span>
                                    <div className="mt-0.5">{renderNextBilling(sub, status)}</div>
                                </div>
                                <div>
                                    <span className="text-gray-400 uppercase tracking-wider text-[10px]">Cycle</span>
                                    <div className="mt-0.5">{renderCycleAutoPay(sub, status)}</div>
                                </div>
                            </div>

                            {/* Card Actions */}
                            <div className="pt-2 border-t border-gray-100">
                                {renderActions(sub, isDeleting, status)}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* ── Desktop Table Layout (visible at md and above) ── */}
            <div className="hidden md:block bg-white border rounded-lg shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                        <thead>
                            <tr className="bg-gray-50 border-b text-xs font-semibold uppercase text-gray-500">
                                <th className="px-3 py-2.5">Name</th>
                                <th className="px-3 py-2.5">Category</th>
                                <th className="px-3 py-2.5">Cost</th>
                                <th className="px-3 py-2.5">Cycle</th>
                                <th className="px-3 py-2.5">Next Billing</th>
                                <th className="px-3 py-2.5">Status</th>
                                <th className="px-3 py-2.5 text-right pr-4">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {subscriptions.map((sub) => {
                                const isDeleting = deletingId === sub._id;
                                const status = sub.status || 'Active';

                                return (
                                    <tr
                                        key={sub._id}
                                        className={`hover:bg-gray-50 transition ${isDeleting ? 'opacity-40' : ''}`}
                                    >
                                        <td className="px-3 py-2.5 font-semibold text-gray-900">{sub.name}</td>
                                        <td className="px-3 py-2.5 text-gray-600">{sub.category}</td>
                                        <td className="px-3 py-2.5 font-bold text-gray-900">{formatCurrency(sub.cost)}</td>
                                        <td className="px-3 py-2.5">{renderCycleAutoPay(sub, status)}</td>
                                        <td className="px-3 py-2.5 text-gray-700">{renderNextBilling(sub, status)}</td>
                                        <td className="px-3 py-2.5">{renderStatusBadge(status)}</td>
                                        <td className="px-3 py-2.5 text-right whitespace-nowrap pr-4">
                                            {renderActions(sub, isDeleting, status, true)}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    );
};

export default SubscriptionTable;
