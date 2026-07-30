import { createUser, deleteUser, payUser, upDateUser } from "./feature/users/action";
import { db } from "@/db";
import { cartItems, media, orders, productCategories, products, users } from "@/db/schema";
import { UserRegister } from "./feature/auth/actions/register";
import { UserLogin } from "./feature/auth/actions/login";
import { cookies } from "next/headers";
import { findSessionWithUser } from "./feature/auth/repositoy";
import UserInfo from "./feature/auth/components/userInfo";


type SPT = {
  error : string
}
interface Params{
  searchParams : SPT
}

export default async function Home({searchParams} : Params){
  const UsersRes = await db.query.users.findMany( {
//          where : (users , {eq})=>eq(users.role , "admin"),
          with:{carts:true , orders:{ with:{items:{with:{product:{with:{productMedia:{with:{media:true}}}}}}} }}
          } )

  const {error :lastError} = await searchParams;

  const ordersRes = await db.select().from(orders);

  const usersOrder = await db.query.users.findMany( {
          where : (users , {eq})=>eq(users.role , "admin"),
          with:{carts:true , orders:{ with:{items:{with:{product:{with:{productMedia:{with:{media:true}}}}}}} }}
          } )

  const sessionId = (await cookies()).get("session_id")
  let sessionWithUser =undefined

  if (sessionId) sessionWithUser = await findSessionWithUser( sessionId.value)
  
//      {console.log(sessionId)}
  //      {sessionWithUser && console.log( sessionWithUser) as any}
  return (
    <div className="">
      <main className="flex flex-col items-center pt-3">
  

        {sessionWithUser&& <UserInfo ></UserInfo>}

       <form action={UserRegister as any} className="flex flex-col items-center w-sm">
          <input name="name"  required/>
          <input type="email" name="email" required/>
          <input type="password" name="password" required/>
          {lastError && <strong className="font-bold text-red-500 pl-auto pr-auto"> خطا!  : 
            {lastError == "email-unique-error" && "ایمیل قبلا ثبت شده است" }
            {lastError == "unknown-error" && "خطای ناشناخته"}
            </strong>
          }
          <button type="submit">Submit</button>
      </form><br />

      <form action={UserLogin as any} className="flex flex-col items-center w-sm">
          <input type="email" name="email" required/>
          <input type="password" name="password" required/>
          {lastError && <strong className="font-bold text-red-500 pl-auto pr-auto"> خطا!  : 
            {lastError == "email-unique-error" && "ایمیل قبلا ثبت شده است" }
            {lastError == "unknown-error" && "خطای ناشناخته"}
            </strong>
          }
          <button type="submit">Submit</button>
      </form>

      <br /><br />



        <img src={usersOrder[3]?.orders[0]?.items[0]?.product?.productMedia[0]?.media?.url } alt="" className="h-7 w-7"/>
      
      {UsersRes.map((e,i)=>{return(
        <div key={e.id}>
          
          {e.name} - {e.wallet}  <br />{e.email}

          {i<3 && <img src={e.orders[0]?.items[0]?.product?.productMedia[0] ? e.orders[0]?.items[0]?.product?.productMedia[0]?.media?.url : undefined } className="h-7 w-7"  />}
          {i==-1 && <p>{JSON.stringify(e.orders[0].items[0].product)}</p>}
          <form action={upDateUser}>
            <input type="number" name="wallet" />
            <input className="hidden" name="id" defaultValue={e.id}/>
            <button type="submit">uppdate</button>
          </form>
          <form action={deleteUser}>
            <input className="hidden" name="id" defaultValue={e.id}/>
            <button>delete</button>
          </form>
          <form action={payUser as any}>
            <input type="number" name="amount" />
            <input className="hidden" name="id" defaultValue={e.id}/>
            <button>payUser</button>
          </form><br />
        </div>
      )})}

      </main>
    </div>
  );
}
