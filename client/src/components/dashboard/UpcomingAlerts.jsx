import { formatDate, formatCurrency, toDateInputValue } from '../../utils/formatters';

const UpcomingAlerts = ({ upcoming = [] }) => {
    if (!upcoming || upcoming.length === 0) return null;

    // Filter upcoming subscriptions in next 7 days using basic for loop
    const upcomingSoon = [];
    let autoPayTotal = 0;
    let renewingCount = 0;
    let endingCount = 0;

    for (let i = 0; i < upcoming.length; i++) {
        const sub = upcoming[i];
        if (sub.status === 'Active') {
            upcomingSoon.push(sub);
            if (sub.autoPay) {
                autoPayTotal += Number(sub.cost) || 0;
                renewingCount++;
            } else {
                endingCount++;
            }
        }
    }

    if (upcomingSoon.length === 0) return null;

    // Badge text: "3 renewing · 1 ending", or just one part when the other is 0
    let countText = '';
    if (endingCount === 0) {
        countText = `${renewingCount} renewal${renewingCount > 1 ? 's' : ''}`;
    } else if (renewingCount === 0) {
        countText = `${endingCount} ending`;
    } else {
        countText = `${renewingCount} renewing · ${endingCount} ending`;
    }

    return (
        <div className="bg-white border rounded-lg p-4 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2">
                <h3 className="text-sm font-semibold tracking-tight text-gray-800">
                    Upcoming (Next 7 Days)
                </h3>
                <div className="flex items-center gap-2">
                    <span className="bg-emerald-50 text-emerald-700 text-xs font-semibold px-2.5 py-0.5 rounded border border-emerald-200">
                        Auto-Pay Due: {formatCurrency(autoPayTotal)}
                    </span>
                    <span className="bg-gray-100 text-gray-600 text-xs font-medium px-2 py-0.5 rounded border">
                        {countText}
                    </span>
                </div>
            </div>

            <div className="divide-y border rounded-lg overflow-hidden bg-gray-50">
                {upcomingSoon.map((sub) => {
                    let daysText = 'Due soon';
                    if (sub.days !== undefined) {
                        if (sub.days === 0) daysText = sub.autoPay ? 'Due today' : 'Ends today';
                        else if (sub.days === 1) daysText = 'Tomorrow';
                        else daysText = `In ${sub.days} days`;
                    }

                    // Future start date: this is the first payment, not a renewal
                    const isFirstPayment = toDateInputValue(sub.startDate) === toDateInputValue(sub.nextBillingDate);

                    return (
                        <div key={sub._id} className="flex items-center justify-between px-3.5 py-2.5 text-sm bg-white">
                            <div>
                                <span className="font-semibold text-gray-900">{sub.name}</span>
                                <span className="text-xs text-gray-500 ml-2">
                                    {formatDate(sub.nextBillingDate)}
                                </span>
                                <span className={`inline-block whitespace-nowrap text-[10px] ml-2 px-1.5 py-0.5 rounded border ${
                                    sub.autoPay
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}>
                                    {sub.autoPay ? 'Auto-Pay' : 'Ends (Auto-Pay off)'}
                                </span>
                                {isFirstPayment && (
                                    <span className="text-[10px] text-gray-400 ml-2">First payment</span>
                                )}
                            </div>

                            <div className="text-right whitespace-nowrap shrink-0 ml-3">
                                <span className="text-xs font-medium text-gray-500 mr-2">{daysText}</span>
                                {sub.autoPay ? (
                                    <span className="font-bold text-gray-900">{formatCurrency(sub.cost)}</span>
                                ) : (
                                    <>
                                        <span className="text-xs text-gray-400 line-through mr-1.5">{formatCurrency(sub.cost)}</span>
                                        <span className="text-xs font-medium text-gray-500">No charge</span>
                                    </>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default UpcomingAlerts;
