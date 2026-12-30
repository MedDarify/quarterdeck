//! What a person earns: one rate up to the quota, a better one for what is above it.

#[derive(Clone, Copy, Debug)]
pub struct Plan {
    pub quota: i64,
    pub rate_bp: i32,
    pub extra_bp: i32,
}

impl Plan {
    /// The commission on everything sold so far in the quarter.
    pub fn earned(self, sold: i64) -> i64 {
        let under = sold.min(self.quota);
        let over = (sold - self.quota).max(0);
        (under * i64::from(self.rate_bp) + over * i64::from(self.extra_bp) + 5_000) / 10_000
    }

    /// What each deal brings, in the order they were won. The parts always add up to `earned` of the whole.
    pub fn each(self, deals: impl IntoIterator<Item = i64>) -> Vec<i64> {
        let mut sold = 0;
        deals
            .into_iter()
            .map(|cents| {
                let before = self.earned(sold);
                sold += cents;
                self.earned(sold) - before
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const PLAN: Plan = Plan { quota: 10_000_000, rate_bp: 600, extra_bp: 900 };

    #[test]
    fn a_better_rate_above_the_quota() {
        assert_eq!(PLAN.earned(0), 0);
        assert_eq!(PLAN.earned(10_000_000), 600_000);
        assert_eq!(PLAN.earned(12_000_000), 600_000 + 180_000);
    }

    #[test]
    fn the_deal_that_crosses_the_quota_is_paid_at_both_rates() {
        assert_eq!(PLAN.each([9_000_000, 2_000_000]), [540_000, 60_000 + 90_000]);
    }

    #[test]
    fn the_parts_add_up_to_the_cent() {
        let deals = [3_333_333, 1, 4_999_999, 2_777_777, 77, 1_234_567];
        assert_eq!(PLAN.each(deals).iter().sum::<i64>(), PLAN.earned(deals.iter().sum()));
    }
}
