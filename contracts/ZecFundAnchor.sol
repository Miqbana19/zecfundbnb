// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ZecFundAnchor — public anchor for sealed ZEC->BNB funding requests.
/// @notice Production design for ZecFundBNB (Shielded Labs x NoirWallet track).
/// The shielded ZEC leg happens in NoirWallet (sendTransaction, fundingSource:
/// "shielded"); the swap/confidential-funding leg settles BNB on BSC (56).
/// This contract anchors only the salted commitment of (amount, BNB address)
/// so a merchant can later verify a selective source-of-funds proof against
/// an immutable on-chain record — without the amount or address ever being
/// public. It custodies nothing and cannot spend.
contract ZecFundAnchor {
    struct Anchor {
        bytes32 commitment; // keccak256(amountZec, salt, bnbAddress)
        uint64 createdAt;
        uint64 fundedAt; // 0 until funded
        bool exists;
    }

    mapping(bytes32 => Anchor) public anchors; // requestId => anchor
    address public immutable registrar; // ZecFundBNB funding service

    event Sealed(bytes32 indexed requestId, bytes32 commitment);
    event Funded(bytes32 indexed requestId, uint64 fundedAt);

    constructor(address _registrar) {
        registrar = _registrar;
    }

    function seal(bytes32 requestId, bytes32 commitment) external {
        require(msg.sender == registrar, "only registrar");
        require(!anchors[requestId].exists, "already sealed");
        anchors[requestId] = Anchor(commitment, uint64(block.timestamp), 0, true);
        emit Sealed(requestId, commitment);
    }

    function markFunded(bytes32 requestId) external {
        require(msg.sender == registrar, "only registrar");
        Anchor storage a = anchors[requestId];
        require(a.exists && a.fundedAt == 0, "not fundable");
        a.fundedAt = uint64(block.timestamp);
        emit Funded(requestId, a.fundedAt);
    }

    /// Merchant-side check: does the disclosed (amount, salt, address) match
    /// the anchored commitment? Read-only; reveals nothing new on-chain.
    function verifyProof(
        bytes32 requestId,
        uint256 amountZecSat,
        bytes32 salt,
        address bnbAddress
    ) external view returns (bool) {
        Anchor storage a = anchors[requestId];
        return a.exists &&
            a.commitment == keccak256(abi.encodePacked(amountZecSat, salt, bnbAddress));
    }
}
