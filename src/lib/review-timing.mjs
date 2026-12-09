export function validReviewTimingStages() {
    return [
        {
            $set: {
                _reviewSubmittedAt: { $cond: [{ $eq: [{ $type: '$submittedAt' }, 'date'] }, '$submittedAt', null] },
                _reviewForwardedAt: { $cond: [{ $eq: [{ $type: '$forwardedAt' }, 'date'] }, '$forwardedAt', null] },
                _reviewVerifiedAt: { $cond: [{ $eq: [{ $type: '$verifiedAt' }, 'date'] }, '$verifiedAt', null] },
            },
        },
        {
            $match: {
                $expr: {
                    $and: [
                        { $eq: [{ $type: '$_reviewSubmittedAt' }, 'date'] },
                        { $eq: [{ $type: '$_reviewForwardedAt' }, 'date'] },
                        { $eq: [{ $type: '$_reviewVerifiedAt' }, 'date'] },
                        { $gte: ['$_reviewForwardedAt', '$_reviewSubmittedAt'] },
                        { $gte: ['$_reviewVerifiedAt', '$_reviewForwardedAt'] },
                    ],
                },
            },
        },
        { $set: { _reviewDurationMs: { $subtract: ['$_reviewVerifiedAt', '$_reviewSubmittedAt'] } } },
        { $match: { _reviewDurationMs: { $gte: 0 } } },
    ];
}
