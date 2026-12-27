import ExpoModulesCore
import StoreKit

// Betaling uden om App Store i EU (docs/DOMAIN.md, "Køb i mobilappen").
// Tilladelsen virker fra iOS 26.2, og kvitteringen findes i EU fra iOS 27.2.
public class ExternalPurchaseModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExternalPurchase")

    AsyncFunction("isEligible") { () async -> Bool in
      guard #available(iOS 26.2, *), AppStore.canMakePayments else { return false }
      return await ExternalPurchaseCustomLink.isEligible
    }

    // Sandt, når brugeren går videre. Apple viser ikke arket igen, hvis
    // brugeren har valgt det fra, og svarer så ja med det samme.
    AsyncFunction("showNotice") { () async throws -> Bool in
      guard #available(iOS 26.2, *) else { return false }
      return try await ExternalPurchaseCustomLink.showNotice(type: .withinApp) == .continued
    }

    AsyncFunction("token") { () async throws -> String? in
      guard #available(iOS 27.2, *) else { return nil }
      return try await ExternalPurchaseCustomLink.token(for: "IN_APP")?.value
    }
  }
}
