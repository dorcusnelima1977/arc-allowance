// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
contract ArcAllowance {
    struct Allowance { address sponsor; address recipient; string label; uint256 amountPerPeriod; uint256 period; uint256 escrow; uint256 lastClaim; bool active; uint256 createdAt; }
    Allowance[] public allowances;
    mapping(address => uint256[]) public asRecipient;
    mapping(address => uint256[]) public asSponsor;
    event AllowanceCreated(uint256 indexed id, address sponsor, address recipient, uint256 amountPerPeriod);
    event Claimed(uint256 indexed id, uint256 amount);
    event Topped(uint256 indexed id, uint256 amount);
    function create(address recipient, string calldata label, uint256 amountPerPeriod, uint256 periodDays) external payable {
        require(recipient != address(0) && amountPerPeriod > 0 && periodDays > 0 && msg.value >= amountPerPeriod, "Invalid");
        uint256 id = allowances.length;
        allowances.push(Allowance(msg.sender, recipient, label, amountPerPeriod, periodDays*1 days, msg.value, block.timestamp - periodDays*1 days, true, block.timestamp));
        asRecipient[recipient].push(id); asSponsor[msg.sender].push(id);
        emit AllowanceCreated(id, msg.sender, recipient, amountPerPeriod);
    }
    function claimable(uint256 id) public view returns (bool) {
        Allowance memory a = allowances[id];
        return a.active && block.timestamp >= a.lastClaim + a.period && a.escrow >= a.amountPerPeriod;
    }
    function claim(uint256 id) external {
        Allowance storage a = allowances[id];
        require(msg.sender == a.recipient && a.active, "Cannot claim");
        require(block.timestamp >= a.lastClaim + a.period, "Too early");
        require(a.escrow >= a.amountPerPeriod, "Empty escrow");
        a.lastClaim = block.timestamp; a.escrow -= a.amountPerPeriod;
        (bool ok,) = payable(a.recipient).call{value: a.amountPerPeriod}(""); require(ok,"fail");
        emit Claimed(id, a.amountPerPeriod);
    }
    function topUp(uint256 id) external payable {
        require(allowances[id].sponsor == msg.sender, "Not sponsor");
        allowances[id].escrow += msg.value;
        emit Topped(id, msg.value);
    }
    function cancel(uint256 id) external {
        Allowance storage a = allowances[id];
        require(msg.sender == a.sponsor && a.active, "Cannot cancel");
        a.active = false; uint256 r = a.escrow; a.escrow = 0;
        if (r > 0) { (bool ok,) = payable(a.sponsor).call{value: r}(""); require(ok,"f"); }
    }
    function nextClaimAt(uint256 id) external view returns (uint256) { return allowances[id].lastClaim + allowances[id].period; }
    function getAllowance(uint256 id) external view returns (Allowance memory) { return allowances[id]; }
    function getAsRecipient(address u) external view returns (uint256[] memory) { return asRecipient[u]; }
    function getAsSponsor(address u) external view returns (uint256[] memory) { return asSponsor[u]; }
    function totalAllowances() external view returns (uint256) { return allowances.length; }
}