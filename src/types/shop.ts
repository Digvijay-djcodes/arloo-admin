export interface Shop {
  id?: string; // Appended by Firebase
  
  shopName: string;
  ownerName: string;
  ownerPhone: string;

  userId: string;
  firebaseUid: string;

  shopAddress: string;
  shopState: string;

  shopLat: number;
  shopLng: number;

  shopImageUrl: string;

  licenseType: string;
  licenseNumber: string;

  role: string;

  shopComplete: boolean;

  createdAt: number;
  updatedAt: number;
}